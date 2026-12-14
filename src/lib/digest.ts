import "server-only";
import { cacheLife } from "next/cache";
import { SOL_MINT } from "./address";
import { attrsOf, cg, num, orElse, rowsOf } from "./coingecko";
import { getTokenCards } from "./onchain";
import { getPnlCalendar, getWalletReport } from "./traders";

const NET = "/onchain/networks/solana";
const STABLE = new Set(["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA"]);
const WEEK = 7 * 86_400;

export type DigestHolding = {
  address: string;
  symbol: string;
  image: string | null;
  valueUsd: number;
  /** What the same amount was worth seven days ago, when a price from then is known */
  weekAgoUsd: number | null;
  changePct: number | null;
  liquidity: number | null;
};

export type Digest = {
  address: string;
  /** Unix seconds: the week runs from `from` to `to` */
  from: number;
  to: number;
  valueUsd: number | null;
  /** What the tokens held now were worth a week ago. Trades in the week are not replayed. */
  weekAgoUsd: number | null;
  holdings: DigestHolding[];
  week: { buys: number; sells: number; boughtUsd: number; soldUsd: number; realizedUsd: number; days: number };
  /** Set when the wallet trades so much that its latest 1,500 trades start inside the week: the day they start */
  tradesFrom: string | null;
  unrealizedUsd: number | null;
  realizedUsd: number | null;
  thin: { symbol: string; valueUsd: number }[];
  doubled: { symbol: string; multiple: number }[];
};

type BalRaw = { data: { attributes: { total_value_usd: string | null; balances: { address: string; symbol: string; value_usd: string | null; total_reserve_in_usd: string | null }[] } } };

/**
 * The price seven days ago against the latest, for one token. A token CoinGecko also lists as a coin uses the coin's
 * daily prices across every market; any other uses the daily closes of the first of its biggest pools that is old enough.
 */
async function weekRatio(address: string): Promise<number | null> {
  "use cache";
  cacheLife("mood");
  type Info = { data: { attributes: { coingecko_coin_id?: string | null } } };
  const info = await cg<Info>(`${NET}/tokens/${address}`).catch(orElse(null));
  const coin = attrsOf<Info["data"]["attributes"]>(info)?.coingecko_coin_id;
  if (coin) {
    const chart = await cg<{ prices?: [number, number][] }>(`/coins/${encodeURIComponent(coin)}/market_chart?vs_currency=usd&days=8&interval=daily`).catch(orElse(null));
    const prices = chart?.prices ?? [];
    if (prices.length >= 2) {
      const latest = prices[prices.length - 1];
      const then = [...prices].reverse().find((p) => p[0] <= latest[0] - WEEK * 1000);
      if (then && then[1] > 0 && latest[1] > 0) return then[1] / latest[1];
    }
  }
  type Pool = { attributes: { address: string } };
  const pools = rowsOf<Pool>(await cg<{ data: Pool[] }>(`${NET}/tokens/${address}/pools?page=1`).catch(orElse(null))).slice(0, 3);
  type Ohlcv = { data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } } };
  for (const pool of pools) {
    const data = await cg<Ohlcv>(`${NET}/pools/${pool.attributes.address}/ohlcv/day?aggregate=1&limit=9&token=${address}&currency=usd`).catch(orElse(null));
    const list = attrsOf<Ohlcv["data"]["attributes"]>(data)?.ohlcv_list ?? [];
    const then = list.find((c) => c[0] <= (list[0]?.[0] ?? 0) - WEEK);
    if (list.length >= 2 && then && list[0][4] > 0 && then[4] > 0) return then[4] / list[0][4];
  }
  return null;
}

/** One wallet's last seven days: what it is worth and how that moved, what it traded, and what is worth a look. */
export async function getDigest(address: string): Promise<Digest> {
  "use cache";
  cacheLife("mood");
  const to = Math.floor(Date.now() / 1000);
  const from = to - WEEK;
  const [bal, report, calendar] = await Promise.all([
    cg<BalRaw>(`/onchain/wallets/${address}/balances?networks=solana`, 20_000).catch(orElse(null)),
    getWalletReport(address).catch(() => null),
    getPnlCalendar(address).catch(() => null),
  ]);
  const wallet = attrsOf<BalRaw["data"]["attributes"]>(bal);
  const rows = (wallet?.balances ?? [])
    // CoinGecko lists native SOL under the system program's address. Zolvy uses the wrapped SOL mint for its price.
    .map((b) => ({ address: b.address === "11111111111111111111111111111111" ? SOL_MINT : b.address, symbol: b.symbol, valueUsd: num(b.value_usd) ?? 0, liquidity: num(b.total_reserve_in_usd) }))
    .filter((b) => b.valueUsd >= 1)
    .sort((a, b) => b.valueUsd - a.valueUsd)
    .slice(0, 12);
  const [ratios, cards] = await Promise.all([
    Promise.all(rows.map((r) => (STABLE.has(r.address) ? Promise.resolve(1) : weekRatio(r.address).catch(() => null)))),
    rows.length ? getTokenCards(rows.map((r) => r.address)).catch(() => ({}) as Awaited<ReturnType<typeof getTokenCards>>) : Promise.resolve({} as Awaited<ReturnType<typeof getTokenCards>>),
  ]);
  const holdings: DigestHolding[] = rows.map((r, i) => {
    const ratio = ratios[i];
    const weekAgoUsd = ratio != null ? r.valueUsd * ratio : null;
    return {
      ...r,
      symbol: r.address === SOL_MINT ? "SOL" : (cards[r.address]?.symbol ?? r.symbol),
      image: cards[r.address]?.image ?? null,
      weekAgoUsd,
      changePct: weekAgoUsd && weekAgoUsd > 0 ? (r.valueUsd / weekAgoUsd - 1) * 100 : null,
    };
  });
  const known = holdings.filter((h) => h.weekAgoUsd != null);
  const valueUsd = num(wallet?.total_value_usd);
  // Holdings with no price from a week ago count at today's value, so they do not show as a gain.
  const weekAgoUsd = valueUsd != null && known.length ? valueUsd - known.reduce((s, h) => s + (h.valueUsd - (h.weekAgoUsd ?? h.valueUsd)), 0) : null;
  const sinceDay = new Date(from * 1000).toISOString().slice(0, 10);
  const days = (calendar?.days ?? []).filter((d) => d.date >= sinceDay);
  return {
    address,
    from,
    to,
    valueUsd,
    weekAgoUsd,
    holdings,
    week: {
      buys: days.reduce((s, d) => s + d.buys, 0),
      sells: days.reduce((s, d) => s + d.sells, 0),
      boughtUsd: days.reduce((s, d) => s + d.boughtUsd, 0),
      soldUsd: days.reduce((s, d) => s + d.soldUsd, 0),
      realizedUsd: days.reduce((s, d) => s + d.realizedUsd, 0),
      days: days.length,
    },
    tradesFrom: calendar?.from && calendar.from > sinceDay && (calendar.trades ?? 0) >= 1_400 ? calendar.from : null,
    unrealizedUsd: report?.unrealizedUsd ?? null,
    realizedUsd: report?.realizedUsd ?? null,
    thin: holdings.filter((h) => h.liquidity != null && h.liquidity < 50_000 && h.valueUsd >= 5).map((h) => ({ symbol: h.symbol, valueUsd: h.valueUsd })),
    doubled: (report?.doubled ?? []).slice(0, 3).map((d) => ({ symbol: d.symbol, multiple: d.multiple })),
  };
}
