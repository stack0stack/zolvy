import "server-only";
import { cacheLife } from "next/cache";
import { SOL_MINT } from "./address";
import { cg, num, orElse, rowsOf } from "./coingecko";
import { getTokenCards } from "./onchain";
import type { TaxTrade } from "./tax-calc";

const NET = "/onchain/networks/solana";

type RawTrade = {
  id: string;
  attributes: {
    block_timestamp: string; tx_hash: string; from_token_address: string; to_token_address: string; volume_in_usd: string | null;
    from_token_amount?: string | null; to_token_amount?: string | null;
  };
};

export type TaxData = { address: string; year: number; trades: TaxTrade[]; symbols: Record<string, string>; oldest: string | null; capped: boolean };

const WINDOW = 30 * 86_400;
const PER_WINDOW_PAGES = 2;

/** One 30 day window of a wallet's swaps (CoinGecko allows 30 days per request), up to 600 of them. */
async function tradeWindow(address: string, from: number, to: number): Promise<{ rows: RawTrade[]; capped: boolean }> {
  "use cache";
  if (to < Date.now() / 1000 - 86_400) cacheLife("mood");
  else cacheLife("market");
  const rows: RawTrade[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < PER_WINDOW_PAGES; page++) {
    const res: { data: RawTrade[]; meta?: { next_cursor?: string | null } } | null = await cg<{ data: RawTrade[]; meta?: { next_cursor?: string | null } }>(
      `${NET}/wallets/${address}/trades?from=${from}&to=${to}&per_page=300${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      20_000,
    ).catch(orElse(null));
    if (!res) break;
    rows.push(...rowsOf<RawTrade>(res));
    cursor = res.meta?.next_cursor ?? null;
    if (!cursor) return { rows, capped: false };
  }
  return { rows, capped: cursor != null };
}

/**
 * A wallet's swaps from the start of the year before the chosen one to the end of the chosen year (or now), oldest
 * first, each with both sides and its dollar value at the time. The year before is read so that tokens bought then
 * have a known cost when they are sold in the chosen year.
 */
export async function getTaxTrades(address: string, year: number): Promise<TaxData> {
  const start = Date.UTC(year - 1, 0, 1) / 1000;
  // CoinGecko refuses a window that ends in the future. Now is rounded to the minute, so a repeat soon after reuses the cache.
  const end = Math.min(Date.UTC(year + 1, 0, 1) / 1000 - 1, Math.floor(Date.now() / 60_000) * 60 - 60);
  const windows: [number, number][] = [];
  for (let from = start; from <= end; from += WINDOW) windows.push([from, Math.min(from + WINDOW - 1, end)]);
  const parts = await Promise.all(windows.map(([f, t]) => tradeWindow(address, f, t)));
  const seen = new Set<string>();
  const trades: TaxTrade[] = [];
  for (const t of parts.flatMap((p) => p.rows)) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    const a = t.attributes;
    trades.push({
      id: t.id, at: a.block_timestamp, tx: a.tx_hash, usd: num(a.volume_in_usd),
      from: { mint: a.from_token_address, amount: num(a.from_token_amount) },
      to: { mint: a.to_token_address, amount: num(a.to_token_amount) },
    });
  }
  trades.sort((x, y) => x.at.localeCompare(y.at));
  const mints = [...new Set(trades.flatMap((t) => [t.from.mint, t.to.mint]))];
  const symbols: Record<string, string> = { [SOL_MINT]: "SOL" };
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += 30) chunks.push(mints.slice(i, i + 30));
  const cards = await Promise.all(chunks.map((c) => getTokenCards(c).catch(() => ({}) as Awaited<ReturnType<typeof getTokenCards>>)));
  for (const list of cards) for (const [mint, card] of Object.entries(list)) if (card?.symbol) symbols[mint] = card.symbol;
  return { address, year, trades, symbols, oldest: trades[0]?.at ?? null, capped: parts.some((p) => p.capped) };
}

/**
 * How much of one money a US dollar bought on each day, from CoinGecko: USDC's daily price in that money divided by
 * its daily price in dollars. Keys are YYYY-MM-DD.
 */
export async function getDollarRates(cur: string, from: number, to: number): Promise<Record<string, number>> {
  "use cache";
  cacheLife("mood");
  if (cur === "usd") return {};
  const day = 86_400;
  const start = Math.floor(from / day) * day - day;
  const end = Math.ceil(to / day) * day + day;
  const path = (vs: string) => `/coins/usd-coin/market_chart/range?vs_currency=${vs}&from=${start}&to=${end}&interval=daily`;
  const [local, dollars] = await Promise.all([cg<{ prices?: [number, number][] }>(path(cur), 20_000), cg<{ prices?: [number, number][] }>(path("usd"), 20_000)]);
  const usdOn = new Map((dollars.prices ?? []).map(([t, p]) => [new Date(t).toISOString().slice(0, 10), p]));
  const out: Record<string, number> = {};
  for (const [t, p] of local.prices ?? []) {
    const date = new Date(t).toISOString().slice(0, 10);
    const u = usdOn.get(date);
    if (p > 0) out[date] = u && u > 0 ? p / u : p;
  }
  return out;
}
