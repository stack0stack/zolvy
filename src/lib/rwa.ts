import "server-only";
import { cacheLife } from "next/cache";
import { cg } from "./coingecko";
import { getCoins, toCoinRows, type CoinRow } from "./markets";
import { getPrices } from "./onchain";

/** One token next to the real thing it follows, and how easy it is to trade on Solana. */
export type RefRow = CoinRow & {
  /** Price of the real thing, in the same unit as the token, or null when no reference is known */
  ref: number | null;
  refLabel: string;
  /** Token price against the reference, in percent: above zero costs more than the real thing */
  gapPct: number | null;
  solana: { address: string; liquidity: number | null } | null;
};

export type RwaBoard = {
  goldOz: number | null;
  silverOz: number | null;
  metals: RefRow[];
  stocks: RefRow[];
  stables: RefRow[];
};

const GRAMS_PER_OZ = 31.1034768;

/** Solana addresses for a few coins, read from CoinGecko's full coin list once and kept small. */
async function solanaAddresses(ids: string[]): Promise<Record<string, string>> {
  "use cache";
  cacheLife("mood");
  const list = await cg<{ id: string; platforms?: Record<string, string | null> }[]>("/coins/list?include_platform=true", 30_000).catch(() => []);
  const want = new Set(ids);
  const out: Record<string, string> = {};
  for (const c of list) if (want.has(c.id) && c.platforms?.solana) out[c.id] = c.platforms.solana;
  return out;
}

/** The share a tokenized stock follows, from its name: "Tesla xStock", "Tesla (Ondo Tokenized Stock)" and "Tesla • Robinhood Token" are all Tesla. */
function shareOf(name: string): string {
  return name
    .replace(/\s*\([^)]*tokenized stock\)\s*$/i, "")
    .replace(/\s*xstocks?\s*$/i, "")
    .replace(/\s*•\s*robinhood token\s*$/i, "")
    .replace(/^backed\s+/i, "")
    .trim()
    .toLowerCase();
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function metalRow(c: CoinRow, oz: number | null, metal: string): RefRow {
  let ref: number | null = null;
  let refLabel = `${metal} spot price not known`;
  if (oz && c.price) {
    // Most gold tokens are one troy ounce; some (Kinesis, VNX) are one gram. Pick the unit the price is close to.
    const perGram = oz / GRAMS_PER_OZ;
    if (Math.abs(c.price / oz - 1) < 0.2) [ref, refLabel] = [oz, `${metal}, one troy ounce`];
    else if (Math.abs(c.price / perGram - 1) < 0.2) [ref, refLabel] = [perGram, `${metal}, one gram`];
    else refLabel = "Unit not one ounce or one gram";
  }
  return { ...c, ref, refLabel, gapPct: ref && c.price ? (c.price / ref - 1) * 100 : null, solana: null };
}

/**
 * Tokens that follow something real, each priced against it: gold and silver tokens against the metal's spot price
 * (CoinGecko exchange rates), tokenized shares on Solana against other issuers' tokens of the same share, and
 * stablecoins against the money they track. Then the money in their Solana pools.
 */
export async function getRwaBoard(): Promise<RwaBoard> {
  "use cache";
  cacheLife("market");
  type Rates = { rates: Record<string, { value: number }> };
  const none = (): CoinRow[] => [];
  const [rates, gold, silver, xstocks, others, ondo, bstocks, stables] = await Promise.all([
    cg<Rates>("/exchange_rates").catch(() => null),
    getCoins("tokenized-gold", "market_cap_desc", 12).catch(none),
    getCoins("tokenized-silver", "market_cap_desc", 6).catch(none),
    getCoins("xstocks-ecosystem", "market_cap_desc", 40).catch(none),
    getCoins("tokenized-stock", "market_cap_desc", 250).catch(none),
    getCoins("tokenized-stock", "market_cap_desc", 250, 2).catch(none),
    getCoins("bstocks-ecosystem", "market_cap_desc", 100).catch(none),
    getStables(),
  ]);
  const r = rates?.rates ?? {};
  const usdPerBtc = r.usd?.value;
  const goldOz = usdPerBtc && r.xau?.value ? usdPerBtc / r.xau.value : null;
  const silverOz = usdPerBtc && r.xag?.value ? usdPerBtc / r.xag.value : null;
  const usdPerEur = usdPerBtc && r.eur?.value ? usdPerBtc / r.eur.value : null;

  const metals = [...gold.map((c) => metalRow(c, goldOz, "Gold")), ...silver.map((c) => metalRow(c, silverOz, "Silver"))].filter((c) => (c.marketCap ?? 0) > 1_000_000);

  // Every other issuer's token of the same share, by name.
  const byShare = new Map<string, number[]>();
  for (const c of [...others, ...ondo, ...bstocks]) {
    if (!c.price || c.id.endsWith("-xstock") || c.id.endsWith("-xstocks")) continue;
    const key = shareOf(c.name);
    byShare.set(key, [...(byShare.get(key) ?? []), c.price]);
  }
  const stockRows: RefRow[] = xstocks.map((c) => {
    const peers = byShare.get(shareOf(c.name)) ?? [];
    const ref = peers.length ? median(peers) : null;
    return {
      ...c, ref,
      refLabel: peers.length ? `${peers.length} other token${peers.length === 1 ? "" : "s"} of ${c.name.replace(/\s*xstocks?$/i, "")}` : "No other issuer found",
      gapPct: ref && c.price ? (c.price / ref - 1) * 100 : null,
      solana: null,
    };
  });

  const stableRows: RefRow[] = stables.map((c) => {
    const eur = c.symbol.toLowerCase().startsWith("eur");
    const ref = eur ? usdPerEur : 1;
    return { ...c, ref, refLabel: eur ? "One euro" : "One US dollar", gapPct: ref && c.price ? (c.price / ref - 1) * 100 : null, solana: null };
  });

  const all = [...metals, ...stockRows, ...stableRows];
  const addresses = await solanaAddresses(all.map((c) => c.id)).catch(() => ({}) as Record<string, string>);
  const mints = [...new Set(Object.values(addresses))];
  const pools: Record<string, { liquidity: number | null }> = {};
  for (let i = 0; i < mints.length; i += 30) Object.assign(pools, await getPrices(mints.slice(i, i + 30)).catch(() => ({})));
  const withPools = (rows: RefRow[]) =>
    rows.map((c) => {
      const a = addresses[c.id];
      return a ? { ...c, href: `/t/${a}`, solana: { address: a, liquidity: pools[a]?.liquidity ?? null } } : c;
    });
  return { goldOz, silverOz, metals: withPools(metals), stocks: withPools(stockRows), stables: withPools(stableRows) };
}

const STABLE_IDS = ["usd-coin", "tether", "paypal-usd", "usds", "ethena-usde", "first-digital-usd", "global-dollar", "euro-coin", "stasis-eurs"];

async function getStables(): Promise<CoinRow[]> {
  const rows = await cg<unknown[]>(`/coins/markets?vs_currency=usd&ids=${STABLE_IDS.join(",")}&order=market_cap_desc&price_change_percentage=1h,24h,7d`).catch(() => []);
  return toCoinRows(rows);
}
