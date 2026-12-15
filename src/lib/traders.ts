import "server-only";
import { cacheLife } from "next/cache";
import { SOL_MINT } from "./address";
import { attrsOf, cg, num, orElse, plain, rowsOf } from "./coingecko";
import { PADS, type Pad } from "./launchpads";
import { getTokenCards } from "./onchain";

const NET = "/onchain/networks/solana";
/** Tokens people pay with. In a trade, the other side is "the token". */
const MONEY = new Set([SOL_MINT, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);

export type WalletTrade = {
  id: string;
  wallet: string;
  at: string;
  side: "buy" | "sell";
  token: string;
  symbol: string;
  image: string | null;
  usd: number | null;
  tx: string;
  /** Price of the token in that trade, and its price when the list was built. Not known for every list. */
  priceThen?: number | null;
  priceNow?: number | null;
};

type RawTrade = {
  id: string;
  attributes: {
    block_timestamp: string; tx_hash: string; tx_from_address: string; from_token_address: string; to_token_address: string; volume_in_usd: string | null;
    from_token_amount?: string | null; to_token_amount?: string | null;
    price_from_in_usd?: string | null; price_to_in_usd?: string | null;
  };
};

/** The latest trades of one wallet, with token names filled in. */
export async function getWalletTrades(address: string): Promise<WalletTrade[]> {
  "use cache";
  cacheLife("market");
  const data = await cg<{ data: RawTrade[] }>(`${NET}/wallets/${address}/trades`);
  const rows = rowsOf<RawTrade>(data)
    // A swap between two kinds of money (SOL to USDC, say) is not a token trade worth copying.
    .filter((t) => !(MONEY.has(t.attributes.from_token_address) && MONEY.has(t.attributes.to_token_address)))
    .slice(0, 40)
    .map((t) => {
    const { from_token_address: from, to_token_address: to } = t.attributes;
    const token = MONEY.has(to) && !MONEY.has(from) ? from : to;
    return {
        id: t.id, wallet: address, at: t.attributes.block_timestamp, side: token === to ? ("buy" as const) : ("sell" as const),
        token, usd: num(t.attributes.volume_in_usd), tx: t.attributes.tx_hash,
        priceThen: num(token === to ? t.attributes.price_to_in_usd : t.attributes.price_from_in_usd),
      };
    });
  const mints = [...new Set(rows.map((r) => r.token))].slice(0, 30);
  const cards = mints.length ? await getTokenCards(mints).catch(() => ({}) as Awaited<ReturnType<typeof getTokenCards>>) : {};
  return rows.map((r) => ({ ...r, symbol: plain(cards[r.token]?.symbol ?? (r.token === SOL_MINT ? "SOL" : "Unknown")), image: cards[r.token]?.image ?? null, priceNow: cards[r.token]?.price ?? null }));
}

export type WalletReport = {
  address: string;
  valueUsd: number | null;
  realizedUsd: number | null;
  unrealizedUsd: number | null;
  tokensTraded: number | null;
  /** Share of sold tokens that closed with a profit, 0 to 100 */
  winRate: number | null;
  /** Share of holdings value sitting in tokens with under $50k of pool money, 0 to 100 */
  hardToSellPct: number | null;
  /** True when CoinGecko has no balance and no trading record for the address */
  empty: boolean;
  holdings: { address: string; symbol: string; valueUsd: number | null; change24h: number | null }[];
  /** Up to 40 holdings worth a dollar or more, biggest first, without SOL and stablecoins */
  held: { address: string; symbol: string; valueUsd: number }[];
  best: { address: string; symbol: string; realizedUsd: number }[];
  /** The tokens that moved this wallet's profit the most, either way */
  tokens: { address: string; symbol: string; realizedUsd: number; unrealizedUsd: number | null; boughtUsd: number | null; soldUsd: number | null }[];
  /** Holdings worth at least twice what was paid for them, biggest multiple first */
  doubled: { address: string; symbol: string; valueUsd: number; multiple: number }[];
};

type PnlRaw = {
  data: {
    attributes: {
      total_realized_pnl_usd: string | null; total_unrealized_pnl_usd: string | null; total_tokens: number | null;
      token_stats: { address: string; symbol: string; realized_pnl_usd: string | null; total_sell_count: number; unrealized_pnl_usd?: string | null; total_buy_usd?: string | null; total_sell_usd?: string | null }[];
    };
  };
};
type BalRaw = {
  data: {
    attributes: {
      total_value_usd: string | null;
      balances: { address: string; symbol: string; value_usd: string | null; h24_price_change_percentage: string | null; total_reserve_in_usd: string | null }[];
    };
  };
};

/** What a wallet holds and how its trading has gone, from CoinGecko wallet data. */
export async function getWalletReport(address: string): Promise<WalletReport> {
  "use cache";
  cacheLife("mood");
  const [pnl, bal] = await Promise.all([
    cg<PnlRaw>(`/onchain/wallets/${address}/pnl?networks=solana`, 20_000).catch(orElse(null)),
    cg<BalRaw>(`/onchain/wallets/${address}/balances?networks=solana`, 20_000).catch(orElse(null)),
  ]);
  const profit = attrsOf<PnlRaw["data"]["attributes"]>(pnl);
  const wallet = attrsOf<BalRaw["data"]["attributes"]>(bal);
  const stats = profit?.token_stats ?? [];
  const sold = stats.filter((s) => s.total_sell_count > 0 && num(s.realized_pnl_usd) != null);
  const balances = wallet?.balances ?? [];
  const total = balances.reduce((sum, b) => sum + (num(b.value_usd) ?? 0), 0);
  const thin = balances.reduce((sum, b) => sum + ((num(b.total_reserve_in_usd) ?? 0) < 50_000 ? (num(b.value_usd) ?? 0) : 0), 0);
  return {
    address,
    valueUsd: num(wallet?.total_value_usd),
    realizedUsd: num(profit?.total_realized_pnl_usd),
    unrealizedUsd: num(profit?.total_unrealized_pnl_usd),
    tokensTraded: profit?.total_tokens ?? null,
    empty: balances.length === 0 && stats.length === 0,
    winRate: sold.length >= 5 ? (sold.filter((s) => (num(s.realized_pnl_usd) ?? 0) > 0).length / sold.length) * 100 : null,
    hardToSellPct: total > 0 ? (thin / total) * 100 : null,
    holdings: balances.slice(0, 8).map((b) => ({ address: b.address, symbol: plain(b.symbol), valueUsd: num(b.value_usd), change24h: num(b.h24_price_change_percentage) })),
    held: balances
      .map((b) => ({ address: b.address, symbol: plain(b.symbol), valueUsd: num(b.value_usd) ?? 0 }))
      .filter((b) => b.valueUsd >= 1 && !MONEY.has(b.address))
      .sort((a, b) => b.valueUsd - a.valueUsd)
      .slice(0, 40),
    best: stats
      .map((s) => ({ address: s.address, symbol: plain(s.symbol), realizedUsd: num(s.realized_pnl_usd) ?? 0 }))
      .sort((a, b) => b.realizedUsd - a.realizedUsd)
      .slice(0, 5),
    tokens: stats
      .map((t) => ({
        address: t.address, symbol: plain(t.symbol), realizedUsd: num(t.realized_pnl_usd) ?? 0, unrealizedUsd: num(t.unrealized_pnl_usd),
        boughtUsd: num(t.total_buy_usd), soldUsd: num(t.total_sell_usd),
      }))
      .sort((a, b) => Math.abs(b.realizedUsd + (b.unrealizedUsd ?? 0)) - Math.abs(a.realizedUsd + (a.unrealizedUsd ?? 0)))
      .slice(0, 15),
    // What a holding cost is its value now less its open profit. Twice that or more is worth a reminder.
    doubled: balances
      .map((b) => {
        const value = num(b.value_usd) ?? 0;
        const open = num(stats.find((s) => s.address === b.address)?.unrealized_pnl_usd);
        const cost = open != null ? value - open : null;
        return { address: b.address, symbol: plain(b.symbol), valueUsd: value, multiple: cost != null && cost > 1 ? value / cost : 0 };
      })
      .filter((b) => b.multiple >= 2 && b.valueUsd >= 5 && !MONEY.has(b.address))
      .sort((a, b) => b.multiple - a.multiple)
      .slice(0, 8),
  };
}

export type HotTrader = { wallet: string; volumeUsd: number; boughtUsd: number; soldUsd: number; trades: number; tokens: string[]; busy: boolean };

type PoolTrades = { token: string; symbol: string; image: string | null; trades: RawTrade[] };

/** The latest trades of the six most active Solana pools. Hot traders and whale trades are both read from this. */
async function trendingTrades(): Promise<PoolTrades[]> {
  "use cache";
  cacheLife("market");
  type Pool = { attributes: { address: string }; relationships: { base_token: { data: { id: string } } } };
  const data = await cg<{ data: Pool[]; included?: TokenRaw[] }>(`${NET}/trending_pools?include=base_token&page=1`);
  const tokens = new Map((data?.included ?? []).map((t) => [t.id, t.attributes]));
  return Promise.all(
    rowsOf<Pool>(data).slice(0, 6).map(async (p) => {
      const token = tokens.get(p.relationships?.base_token?.data?.id);
      const trades = await cg<{ data: RawTrade[] }>(`${NET}/pools/${p.attributes.address}/trades`).then((d) => rowsOf<RawTrade>(d)).catch(() => [] as RawTrade[]);
      return { token: token?.address ?? "", symbol: plain(token?.symbol ?? "Unknown"), image: token?.image_url?.startsWith("http") ? token.image_url : null, trades };
    }),
  );
}

/** Wallets doing the most volume right now in the most traded Solana pools. */
export async function getHotTraders(): Promise<HotTrader[]> {
  "use cache";
  cacheLife("market");
  const byWallet = new Map<string, HotTrader>();
  for (const pool of await trendingTrades()) {
    for (const t of pool.trades) {
      const wallet = t.attributes.tx_from_address;
      const row = byWallet.get(wallet) ?? { wallet, volumeUsd: 0, boughtUsd: 0, soldUsd: 0, trades: 0, tokens: [], busy: false };
      const usd = num(t.attributes.volume_in_usd) ?? 0;
      row.volumeUsd += usd;
      if (t.attributes.to_token_address === pool.token) row.boughtUsd += usd;
      else row.soldUsd += usd;
      row.trades += 1;
      if (!row.tokens.includes(pool.symbol)) row.tokens.push(pool.symbol);
      byWallet.set(wallet, row);
    }
  }
  return [...byWallet.values()]
    .map((r) => ({ ...r, busy: r.trades >= 40 }))
    .sort((a, b) => b.volumeUsd - a.volumeUsd)
    .slice(0, 25);
}

/** The biggest single trades (at least $1,000) in the most traded Solana pools right now. */
export async function getWhaleTrades(): Promise<WalletTrade[]> {
  "use cache";
  cacheLife("market");
  const rows: WalletTrade[] = [];
  for (const pool of await trendingTrades()) {
    for (const t of pool.trades) {
      const usd = num(t.attributes.volume_in_usd);
      if (usd == null || usd < 1000 || !pool.token) continue;
      rows.push({
        id: t.id, wallet: t.attributes.tx_from_address, at: t.attributes.block_timestamp,
        side: t.attributes.to_token_address === pool.token ? "buy" : "sell", token: pool.token, symbol: pool.symbol, image: pool.image, usd, tx: t.attributes.tx_hash,
      });
    }
  }
  return rows.sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0)).slice(0, 40);
}

export type PulseRow = {
  address: string;
  pool: string;
  symbol: string;
  name: string;
  image: string | null;
  price: number | null;
  marketCap: number | null;
  createdAt: string | null;
  liquidity: number | null;
  volume24h: number | null;
  m5: number | null;
  h1: number | null;
  h6: number | null;
  h24: number | null;
  buys24: number;
  sells24: number;
  buysH1: number;
  sellsH1: number;
  buyersH1: number;
  sellersH1: number;
  volumeH1: number | null;
};

type PoolRaw = {
  attributes: {
    address: string; base_token_price_usd: string | null; pool_created_at: string | null; reserve_in_usd: string | null;
    fdv_usd?: string | null; market_cap_usd?: string | null;
    price_change_percentage?: Record<string, string | null>; volume_usd?: Record<string, string | null>;
    transactions?: Record<string, { buys: number; sells: number; buyers: number; sellers: number }>;
  };
  relationships: { base_token: { data: { id: string } } };
};
type TokenRaw = { id: string; attributes: { address: string; name: string; symbol: string; image_url: string | null } };

function pulseRows(data: { data: PoolRaw[]; included?: TokenRaw[] }): PulseRow[] {
  const tokens = new Map((data?.included ?? []).map((t) => [t.id, t.attributes]));
  const seen = new Set<string>();
  const rows: PulseRow[] = [];
  for (const p of rowsOf<PoolRaw>(data)) {
    const token = tokens.get(p.relationships?.base_token?.data?.id);
    if (!token || seen.has(token.address)) continue;
    seen.add(token.address);
    const a = p.attributes;
    const h1 = a.transactions?.h1;
    const h24 = a.transactions?.h24;
    rows.push({
      address: token.address, pool: a.address, symbol: plain(token.symbol), name: plain(token.name),
      image: token.image_url?.startsWith("http") ? token.image_url : null,
      price: num(a.base_token_price_usd), marketCap: num(a.market_cap_usd) ?? num(a.fdv_usd), createdAt: a.pool_created_at,
      liquidity: num(a.reserve_in_usd), volume24h: num(a.volume_usd?.h24),
      m5: num(a.price_change_percentage?.m5), h1: num(a.price_change_percentage?.h1), h6: num(a.price_change_percentage?.h6),
      h24: num(a.price_change_percentage?.h24), buys24: h24?.buys ?? 0, sells24: h24?.sells ?? 0,
      buysH1: h1?.buys ?? 0, sellsH1: h1?.sells ?? 0, buyersH1: h1?.buyers ?? 0, sellersH1: h1?.sellers ?? 0, volumeH1: num(a.volume_usd?.h1),
    });
  }
  return rows;
}

export type PulseKind = "new" | "trending" | "alpha";
export type BoardKind = PulseKind | "gainers" | "active";
/** Optional limits a user can set on a board. Unset fields are not applied. */
export type BoardFilter = { liqMin?: number; ageMaxH?: number; volMin?: number; capMin?: number; capMax?: number };

const MEGA = "/onchain/pools/megafilter?networks=solana&include=base_token";
const SORTS: Record<BoardKind, string> = {
  new: "pool_created_at_desc", trending: "h1_trending", alpha: "h24_volume_usd_desc", gainers: "h24_price_change_percentage_desc", active: "h24_tx_count_desc",
};

/**
 * One page of a live board. Without limits, New and Trending come straight from their own endpoints.
 * Every other case goes through the megafilter, which is what lets the user set limits.
 */
export async function getBoard(kind: BoardKind, page: number, filter: BoardFilter): Promise<PulseRow[]> {
  "use cache";
  cacheLife("market");
  const limited = Object.values(filter).some((v) => v != null);
  if (!limited && (kind === "new" || kind === "trending")) {
    return pulseRows(await cg(`${NET}/${kind === "new" ? "new_pools" : "trending_pools"}?include=base_token&page=${page}`));
  }
  const liqMin = filter.liqMin ?? (kind === "alpha" ? 50_000 : kind === "gainers" || kind === "active" ? 20_000 : undefined);
  const ageMax = filter.ageMaxH ?? (kind === "alpha" ? 168 : undefined);
  const q = [
    liqMin != null ? `reserve_in_usd_min=${liqMin}` : "",
    kind === "alpha" ? "pool_created_hour_min=24" : "",
    ageMax != null ? `pool_created_hour_max=${ageMax}` : "",
    filter.volMin != null ? `h24_volume_usd_min=${filter.volMin}` : "",
    filter.capMin != null ? `fdv_usd_min=${filter.capMin}` : "",
    filter.capMax != null ? `fdv_usd_max=${filter.capMax}` : "",
    `sort=${SORTS[kind]}`, `page=${page}`,
  ].filter(Boolean).join("&");
  return pulseRows(await cg(`${MEGA}&${q}`));
}

/** First page of a board with no limits. */
export async function getPulse(kind: PulseKind): Promise<PulseRow[]> {
  return getBoard(kind, 1, {});
}

/** The most active pools of one exchange on Solana. */
export async function getDexPools(dex: string): Promise<PulseRow[]> {
  "use cache";
  cacheLife("market");
  return pulseRows(await cg(`${NET}/dexes/${dex}/pools?include=base_token&page=1`));
}

export type LaunchRow = PulseRow & { graduation: number | null; completed: boolean };
export type Launchpad = {
  curve: LaunchRow[];
  almost: LaunchRow[];
  graduated: LaunchRow[];
  /** Graduated in the last 3 days and now trading under $500 a day. Only for pump.fun, where graduates move to one known exchange. */
  quiet: LaunchRow[];
  at: string;
  scanned: number;
};
/** Limits a reader can switch on. CoinGecko applies them, so they narrow what is fetched, not only what is shown. */
export type LaunchFilter = { social?: boolean; holders?: number; top10?: number; pad?: Pad };

/**
 * Pump.fun tokens by how far along their bonding curve they are. A token "graduates" to an open
 * exchange pool when the curve fills up. The percentage comes from CoinGecko's launchpad data.
 * Several lists are merged so that each column has enough rows: what is trending on the curve,
 * what is trading above a small market cap (where tokens close to graduating sit), the most
 * traded, the newest, and the pools that opened on PumpSwap in the last day.
 */
export async function getLaunchpad(filter: LaunchFilter = {}): Promise<Launchpad> {
  "use cache";
  cacheLife("live");
  const limits = [
    filter.social ? "&checks=has_social" : "",
    filter.holders ? `&holder_count_min=${filter.holders}` : "",
    filter.top10 ? `&top_10_holders_percentage_max=${filter.top10}` : "",
  ].join("");
  const pad = PADS[filter.pad ?? "pump"];
  const pump = `${MEGA}&dexes=${pad.dexes}${limits}`;
  const near = `${pump}&fdv_usd_min=6000&tx_count_min=5&tx_count_duration=1h&sort=h1_trending`;
  const get = (path: string) => cg<Parameters<typeof pulseRows>[0]>(path).then(pulseRows).catch(() => [] as PulseRow[]);
  const none = Promise.resolve([] as PulseRow[]);
  const [hot, near1, near2, busy, fresh, moved, gone] = await Promise.all([
    get(`${pump}&sort=h1_trending&page=1`),
    get(`${near}&page=1`),
    get(`${near}&page=2`),
    get(`${pump}&sort=h24_volume_usd_desc&page=1`),
    get(`${pump}&sort=pool_created_at_desc&page=1`),
    pad.next ? get(`${MEGA}&dexes=${pad.next}${limits}&pool_created_hour_max=24&sort=pool_created_at_desc&page=1`) : none,
    pad.next ? get(`${MEGA}&dexes=${pad.next}&pool_created_hour_max=72&h24_volume_usd_max=500&sort=pool_created_at_desc&page=1`) : none,
  ]);
  const onCurve = [...new Map([...near1, ...near2, ...hot, ...busy, ...fresh].map((r) => [r.address, r])).values()].slice(0, 120);
  type Multi = { attributes: { address: string; launchpad_details?: { graduation_percentage: number | null; completed: boolean | null } | null } };
  const details = new Map<string, Multi["attributes"]["launchpad_details"]>();
  const groups = Array.from({ length: Math.ceil(onCurve.length / 30) }, (_, i) => onCurve.slice(i * 30, i * 30 + 30));
  await Promise.all(
    groups.map((group) =>
      cg<{ data: Multi[] }>(`${NET}/tokens/multi/${group.map((r) => r.address).join(",")}`)
        .then((d) => rowsOf<Multi>(d).forEach((t) => details.set(t.attributes.address, t.attributes.launchpad_details)))
        .catch(() => undefined),
    ),
  );
  const rows: LaunchRow[] = onCurve.map((r) => {
    const d = details.get(r.address);
    return { ...r, graduation: d?.graduation_percentage ?? null, completed: Boolean(d?.completed) };
  });
  const open = rows.filter((r) => !r.completed && r.graduation != null);
  const done = [...moved.map((r) => ({ ...r, graduation: 100, completed: true })), ...rows.filter((r) => r.completed)]
    .filter((r, i, all) => all.findIndex((x) => x.address === r.address) === i)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  return {
    curve: open.filter((r) => (r.graduation ?? 0) < 60).sort((a, b) => (b.volumeH1 ?? 0) - (a.volumeH1 ?? 0)).slice(0, 40),
    almost: open.filter((r) => (r.graduation ?? 0) >= 60).sort((a, b) => (b.graduation ?? 0) - (a.graduation ?? 0)).slice(0, 40),
    graduated: done.slice(0, 40),
    quiet: gone.slice(0, 12).map((r) => ({ ...r, graduation: 100, completed: true })),
    at: new Date().toISOString(),
    scanned: onCurve.length + moved.length,
  };
}

export type PnlDay = { date: string; realizedUsd: number; buys: number; sells: number; boughtUsd: number; soldUsd: number };
export type PnlCalendar = { address: string; days: PnlDay[]; from: string | null; trades: number; unpricedSells: number };

type Move = { id: string; at: string; side: "buy" | "sell"; token: string; usd: number; amount: number | null };

/**
 * A wallet's token trades over the last 30 days, up to 1,500, newest first. Swaps between two kinds of money are left
 * out. CoinGecko answers only the last 7 days unless a window is given, and a window may span at most 30 days.
 */
async function walletHistory(address: string): Promise<Move[]> {
  "use cache";
  cacheLife("mood");
  const seen = new Set<string>();
  const moves: Move[] = [];
  let cursor: string | null = null;
  // Rounded to the minute and a minute back: CoinGecko refuses a window that ends in the future.
  const to = Math.floor(Date.now() / 60_000) * 60 - 60;
  const from = to - 30 * 86_400 + 60;
  for (let page = 0; page < 5; page++) {
    const res: { data: RawTrade[]; meta?: { next_cursor?: string | null } } | null = await cg<{ data: RawTrade[]; meta?: { next_cursor?: string | null } }>(
      `${NET}/wallets/${address}/trades?from=${from}&to=${to}&per_page=300${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      20_000,
    ).catch(orElse(null));
    if (!res) break;
    const page = rowsOf<RawTrade>(res);
    for (const t of page) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      const { from_token_address: from, to_token_address: to } = t.attributes;
      if (MONEY.has(from) && MONEY.has(to)) continue;
      const selling = MONEY.has(to) && !MONEY.has(from);
      moves.push({
        id: t.id, at: t.attributes.block_timestamp, side: selling ? "sell" : "buy", token: selling ? from : to,
        usd: num(t.attributes.volume_in_usd) ?? 0, amount: num(selling ? t.attributes.from_token_amount : t.attributes.to_token_amount),
      });
    }
    cursor = res.meta?.next_cursor ?? null;
    if (!cursor || page.length === 0) break;
  }
  return moves;
}

/**
 * Realised profit per day for one wallet. Each sale is compared with the wallet's average buy price
 * for that token (from CoinGecko's wallet PnL). Sales of tokens with no known buy price are counted
 * but not priced. Looks back over the last 30 days (up to 1,500 trades).
 */
export async function getPnlCalendar(address: string): Promise<PnlCalendar> {
  "use cache";
  cacheLife("mood");
  type Stats = { data: { attributes: { token_stats: { address: string; average_buy_price_usd: string | null }[] } } };
  const [stats, moves] = await Promise.all([cg<Stats>(`/onchain/wallets/${address}/pnl?networks=solana`, 20_000).catch(orElse(null)), walletHistory(address)]);
  const avgBuy = new Map((attrsOf<Stats["data"]["attributes"]>(stats)?.token_stats ?? []).map((t) => [t.address, num(t.average_buy_price_usd)]));
  const days = new Map<string, PnlDay>();
  let unpricedSells = 0;
  for (const m of moves) {
    const date = m.at.slice(0, 10);
    const day = days.get(date) ?? { date, realizedUsd: 0, buys: 0, sells: 0, boughtUsd: 0, soldUsd: 0 };
    if (m.side === "sell") {
      day.sells += 1;
      day.soldUsd += m.usd;
      const avg = avgBuy.get(m.token);
      if (avg != null && m.amount != null) day.realizedUsd += m.usd - avg * m.amount;
      else unpricedSells += 1;
    } else {
      day.buys += 1;
      day.boughtUsd += m.usd;
    }
    days.set(date, day);
  }
  const sorted = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  return { address, days: sorted, from: sorted[0]?.date ?? null, trades: moves.length, unpricedSells };
}

export type TraderStyle = {
  trades: number;
  buys: number;
  sells: number;
  tokens: number;
  from: string | null;
  to: string | null;
  activeDays: number;
  tradesPerDay: number | null;
  medianBuyUsd: number | null;
  biggestBuyUsd: number | null;
  /** Median minutes between a buy and the next sale of the same token */
  medianHoldMinutes: number | null;
  /** Share of those holds that lasted under 10 minutes, 0 to 100 */
  quickPct: number | null;
  /** Trades per hour of the day, in UTC, midnight first */
  hours: number[];
  /** One word for the pace: how long it usually holds */
  pace: "Flips in minutes" | "In and out the same day" | "Holds for days" | "Not enough closed trades";
};

const median = (values: number[]) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** How a wallet trades, read from its token trades of the last 30 days: size, pace, hold time and hours of the day. */
export async function getTraderStyle(address: string): Promise<TraderStyle> {
  "use cache";
  cacheLife("mood");
  const moves = [...(await walletHistory(address))].sort((a, b) => a.at.localeCompare(b.at));
  const buys = moves.filter((m) => m.side === "buy");
  const hours = new Array<number>(24).fill(0);
  const open = new Map<string, number[]>();
  const holds: number[] = [];
  for (const m of moves) {
    const time = Date.parse(m.at);
    hours[new Date(time).getUTCHours()] += 1;
    const queue = open.get(m.token) ?? [];
    if (m.side === "buy") queue.push(time);
    else if (queue.length > 0) holds.push((time - (queue.shift() as number)) / 60_000);
    open.set(m.token, queue);
  }
  const days = new Set(moves.map((m) => m.at.slice(0, 10)));
  const hold = median(holds);
  return {
    trades: moves.length, buys: buys.length, sells: moves.length - buys.length, tokens: new Set(moves.map((m) => m.token)).size,
    from: moves[0]?.at ?? null, to: moves[moves.length - 1]?.at ?? null, activeDays: days.size,
    tradesPerDay: days.size > 0 ? moves.length / days.size : null,
    medianBuyUsd: median(buys.map((m) => m.usd).filter((v) => v > 0)),
    biggestBuyUsd: buys.length ? Math.max(...buys.map((m) => m.usd)) : null,
    medianHoldMinutes: hold,
    quickPct: holds.length >= 3 ? (holds.filter((h) => h < 10).length / holds.length) * 100 : null,
    hours,
    pace: holds.length < 3 || hold == null ? "Not enough closed trades" : hold < 30 ? "Flips in minutes" : hold < 1440 ? "In and out the same day" : "Holds for days",
  };
}

export type Idea = { id: string; title: string; rule: string; rows: (PulseRow & { why: string })[] };

/** Rule based ideas. Every card shows the numbers that put it there. */
export async function getIdeas(): Promise<Idea[]> {
  "use cache";
  cacheLife("market");
  const [alpha, trending] = await Promise.all([getPulse("alpha").catch(() => []), getPulse("trending").catch(() => [])]);
  const pool = [...new Map([...alpha, ...trending].map((r) => [r.address, r])).values()].filter((r) => (r.liquidity ?? 0) >= 50_000);
  const pick = (test: (r: PulseRow) => boolean, why: (r: PulseRow) => string, score: (r: PulseRow) => number) =>
    pool.filter(test).sort((a, b) => score(b) - score(a)).slice(0, 8).map((r) => ({ ...r, why: why(r) }));
  return [
    {
      id: "buyers", title: "More buyers than sellers",
      rule: "At least 20 buyers in the last hour, and 1.5 times more buyers than sellers. Pool money above $50k.",
      rows: pick((r) => r.buyersH1 >= 20 && r.buyersH1 >= r.sellersH1 * 1.5, (r) => `${r.buyersH1} buyers against ${r.sellersH1} sellers in the last hour`, (r) => r.buyersH1 / Math.max(1, r.sellersH1)),
    },
    {
      id: "surge", title: "Volume picking up",
      rule: "The last hour traded at more than twice the average hourly pace of the last 24 hours. Pool money above $50k.",
      rows: pick(
        (r) => (r.volumeH1 ?? 0) > 5_000 && (r.volumeH1 ?? 0) * 24 > (r.volume24h ?? Infinity) * 2,
        (r) => `Last hour ran at ${(((r.volumeH1 ?? 0) * 24) / Math.max(1, r.volume24h ?? 1)).toFixed(1)} times the daily pace`,
        (r) => ((r.volumeH1 ?? 0) * 24) / Math.max(1, r.volume24h ?? 1),
      ),
    },
    {
      id: "steady", title: "Rising on every clock",
      rule: "Price is up over 5 minutes, 1 hour and 24 hours at the same time. Pool money above $50k.",
      rows: pick((r) => (r.m5 ?? 0) > 0 && (r.h1 ?? 0) > 0 && (r.h24 ?? 0) > 0, (r) => `Up ${r.h1?.toFixed(1)}% in 1 hour and ${r.h24?.toFixed(1)}% in 24 hours`, (r) => r.h1 ?? 0),
    },
    {
      id: "dip", title: "Down, with buyers coming back",
      rule: "Price is down 15% or more over 24 hours, but the last hour has more buyers than sellers and the price is up. Pool money above $50k.",
      rows: pick(
        (r) => (r.h24 ?? 0) <= -15 && (r.h1 ?? 0) > 0 && r.buyersH1 > r.sellersH1 && r.buyersH1 >= 10,
        (r) => `Down ${Math.abs(r.h24 ?? 0).toFixed(0)}% in 24 hours, up ${r.h1?.toFixed(1)}% this hour with ${r.buyersH1} buyers against ${r.sellersH1} sellers`,
        (r) => r.buyersH1 / Math.max(1, r.sellersH1),
      ),
    },
    {
      id: "deep", title: "Deep pool for its size",
      rule: "The pool holds at least a tenth of the market cap, so the price is hard to push around. Pool money above $50k.",
      rows: pick(
        (r) => (r.marketCap ?? 0) > 0 && (r.liquidity ?? 0) / (r.marketCap ?? 1) >= 0.1 && (r.volumeH1 ?? 0) > 1_000,
        (r) => `Pool money is ${(((r.liquidity ?? 0) / (r.marketCap ?? 1)) * 100).toFixed(0)}% of a market cap of ${Math.round((r.marketCap ?? 0) / 1000).toLocaleString("en-US")}K`,
        (r) => (r.liquidity ?? 0) / (r.marketCap ?? 1),
      ),
    },
    {
      id: "crowd", title: "Most wallets trading",
      rule: "The most different wallets buying and selling in the last hour. Counts wallets, not trades. Pool money above $50k.",
      rows: pick((r) => r.buyersH1 + r.sellersH1 >= 40, (r) => `${r.buyersH1 + r.sellersH1} wallets traded it in the last hour, in ${r.buysH1 + r.sellsH1} trades`, (r) => r.buyersH1 + r.sellersH1),
    },
  ];
}

export type MemeTrader = {
  wallet: string;
  /** The name CoinGecko has on record for this address, when it has one */
  name: string | null;
  realizedUsd: number;
  boughtUsd: number;
  soldUsd: number;
  /** Buys plus sells across the tokens it was found on */
  trades: number;
  /** Tokens it closed with a profit */
  wins: number;
  tokens: { address: string; symbol: string; realizedUsd: number; buys: number; sells: number }[];
  /** False when the trade count on any one token is too high for a person, or it sold without ever buying */
  byHand: boolean;
};
export type MemeBoard = {
  tokens: { address: string; symbol: string; image: string | null }[];
  /** Top trader rows read across those tokens */
  rows: number;
  /** Every wallet seen, and how many of them trade by hand */
  wallets: number;
  handCount: number;
  hand: MemeTrader[];
  all: MemeTrader[];
  named: MemeTrader[];
  at: string;
};

const HAND_LIMIT = 150;
/** A price that sits at one dollar is a stablecoin. Its biggest "traders" are arbitrage desks, not people to copy. */
const pegged = (price: number | null | undefined) => price != null && price > 0.97 && price < 1.03;

/**
 * The wallets with the most realised profit on the memecoins people are trading most right now.
 * For each of up to 30 tokens (trending pools, the busiest PumpSwap pools and what is hot on the
 * pump.fun curve) CoinGecko returns its 50 most profitable traders. A wallet that shows up on
 * several of them is added together. Names come from CoinGecko's address labels and nowhere else.
 */
export async function getMemeTraders(): Promise<MemeBoard> {
  "use cache";
  cacheLife("mood");
  type Listed = { data: PoolRaw[]; included?: TokenRaw[] };
  const list = (path: string, take: number) =>
    cg<Listed>(path)
      .then((d) => pulseRows(d).slice(0, take))
      .catch(orElse([] as PulseRow[]));
  const [trending, swap, curve, young] = await Promise.all([
    list(`${NET}/trending_pools?include=base_token&page=1`, 9),
    list(`${MEGA}&dexes=pumpswap&sort=h24_volume_usd_desc&page=1`, 8),
    list(`${MEGA}&dexes=pump-fun&sort=h1_trending&page=1`, 9),
    list(`${MEGA}&dexes=pumpswap&pool_created_hour_max=72&sort=h24_volume_usd_desc&page=1`, 6),
  ]);
  const tokens = [...new Map([...trending, ...swap, ...curve, ...young].map((r) => [r.address, r])).values()]
    .filter((r) => !MONEY.has(r.address) && !(pegged(r.price) && Math.abs(r.h24 ?? 0) < 2))
    .slice(0, 30);

  type Raw = {
    address: string; name: string | null; label: string | null; realized_pnl_usd: string | null;
    total_buy_count: number | null; total_sell_count: number | null; total_buy_usd: string | null; total_sell_usd: string | null;
  };
  const byWallet = new Map<string, MemeTrader>();
  let rows = 0;
  await Promise.all(
    tokens.map(async (token) => {
      const data = await cg<{ data: { attributes: { traders: Raw[] } } }>(`${NET}/tokens/${token.address}/top_traders?traders=50&sort=realized_pnl_usd_desc&include_address_label=true`).catch(orElse(null));
      for (const t of attrsOf<{ traders?: Raw[] }>(data)?.traders ?? []) {
        rows += 1;
        const buys = t.total_buy_count ?? 0;
        const sells = t.total_sell_count ?? 0;
        const realized = num(t.realized_pnl_usd) ?? 0;
        const row = byWallet.get(t.address) ?? { wallet: t.address, name: null, realizedUsd: 0, boughtUsd: 0, soldUsd: 0, trades: 0, wins: 0, tokens: [], byHand: true };
        row.name = row.name ?? (t.name ? plain(t.name).slice(0, 24) : null);
        row.realizedUsd += realized;
        row.boughtUsd += num(t.total_buy_usd) ?? 0;
        row.soldUsd += num(t.total_sell_usd) ?? 0;
        row.trades += buys + sells;
        if (realized > 0) row.wins += 1;
        if (buys + sells > HAND_LIMIT || buys === 0) row.byHand = false;
        row.tokens.push({ address: token.address, symbol: token.symbol, realizedUsd: realized, buys, sells });
        byWallet.set(t.address, row);
      }
    }),
  );
  const everyone = [...byWallet.values()].map((t) => ({ ...t, tokens: t.tokens.sort((a, b) => b.realizedUsd - a.realizedUsd).slice(0, 5) }));
  const ranked = everyone.filter((t) => t.realizedUsd > 0).sort((a, b) => b.realizedUsd - a.realizedUsd);
  return {
    tokens: tokens.map((t) => ({ address: t.address, symbol: plain(t.symbol), image: t.image })),
    rows,
    wallets: everyone.length,
    handCount: everyone.filter((t) => t.byHand).length,
    hand: ranked.filter((t) => t.byHand).slice(0, 60),
    all: ranked.slice(0, 60),
    named: everyone.filter((t) => t.name).sort((a, b) => b.realizedUsd - a.realizedUsd).slice(0, 30),
    at: new Date().toISOString(),
  };
}

export type CopyPick = MemeTrader & { report: WalletReport };

/**
 * Top memecoin traders that also pass three plain tests on their whole wallet: they trade by hand,
 * the wallet shows a realised profit overall, and at least half of the tokens it sold closed in profit.
 * A fact sheet, not a promise: past results say little about the next trade.
 */
export async function getWorthCopying(): Promise<CopyPick[]> {
  "use cache";
  cacheLife("mood");
  const board = await getMemeTraders();
  const candidates = [...board.hand]
    .filter((t) => t.realizedUsd >= 500)
    .sort((a, b) => b.wins - a.wins || b.realizedUsd - a.realizedUsd)
    .slice(0, 16);
  const reports = await Promise.all(candidates.map((t) => getWalletReport(t.wallet).catch(orElse(null))));
  return candidates
    .map((t, i) => ({ ...t, report: reports[i] }))
    .filter((t): t is CopyPick => t.report != null && !t.report.empty && (t.report.realizedUsd ?? 0) > 0 && (t.report.winRate ?? 0) >= 50)
    .sort((a, b) => b.wins - a.wins || (b.report.realizedUsd ?? 0) - (a.report.realizedUsd ?? 0));
}

export type SmartBuy = {
  token: string;
  symbol: string;
  image: string | null;
  price: number | null;
  /** The watched wallets that bought it, biggest buyer first */
  buyers: { wallet: string; name: string | null; usd: number }[];
  boughtUsd: number;
  soldUsd: number;
  /** How many of the watched wallets sold it in the same window */
  sellers: number;
  lastBuyAt: string;
};
export type SmartMoney = {
  watched: { wallet: string; name: string | null }[];
  buys: SmartBuy[];
  feed: WalletTrade[];
  hours: number;
  /** Dollars bought and sold by the watched wallets in each of the last 24 hours, oldest first */
  byHour: { label: string; up: number; down: number }[];
  at: string;
};

/**
 * What the wallets from "Worth copying" and the named traders did in the last 24 hours: the tokens
 * they bought, how many of them bought each one, and their latest trades in one feed.
 */
export async function getSmartMoney(): Promise<SmartMoney> {
  "use cache";
  cacheLife("mood");
  const hours = 24;
  const [board, picks] = await Promise.all([getMemeTraders(), getWorthCopying().catch(orElse([] as CopyPick[]))]);
  const pool = [...picks, ...board.named.filter((t) => t.byHand), ...board.hand];
  const watched = [...new Map(pool.map((t) => [t.wallet, { wallet: t.wallet, name: t.name }])).values()].slice(0, 12);
  const since = Date.now() - hours * 3_600_000;
  const lists = await Promise.all(
    watched.map((w) =>
      cg<{ data: RawTrade[] }>(`${NET}/wallets/${w.wallet}/trades`)
        .then((d) => rowsOf<RawTrade>(d))
        .catch(orElse([] as RawTrade[])),
    ),
  );
  type Moved = { id: string; wallet: string; name: string | null; at: string; side: "buy" | "sell"; token: string; usd: number | null; tx: string; priceThen: number | null };
  const moves: Moved[] = [];
  lists.forEach((trades, i) => {
    for (const t of trades) {
      const { from_token_address: from, to_token_address: to } = t.attributes;
      if (MONEY.has(from) && MONEY.has(to)) continue;
      if (Date.parse(t.attributes.block_timestamp) < since) continue;
      const token = MONEY.has(to) && !MONEY.has(from) ? from : to;
      moves.push({
        id: t.id, wallet: watched[i].wallet, name: watched[i].name, at: t.attributes.block_timestamp, side: token === to ? "buy" : "sell",
        token, usd: num(t.attributes.volume_in_usd), tx: t.attributes.tx_hash,
        priceThen: num(token === to ? t.attributes.price_to_in_usd : t.attributes.price_from_in_usd),
      });
    }
  });
  const byToken = new Map<string, { buyers: Map<string, { name: string | null; usd: number }>; sellers: Set<string>; boughtUsd: number; soldUsd: number; lastBuyAt: string }>();
  for (const m of moves) {
    const row = byToken.get(m.token) ?? { buyers: new Map(), sellers: new Set<string>(), boughtUsd: 0, soldUsd: 0, lastBuyAt: "" };
    if (m.side === "buy") {
      const b = row.buyers.get(m.wallet) ?? { name: m.name, usd: 0 };
      b.usd += m.usd ?? 0;
      row.buyers.set(m.wallet, b);
      row.boughtUsd += m.usd ?? 0;
      if (m.at > row.lastBuyAt) row.lastBuyAt = m.at;
    } else {
      row.sellers.add(m.wallet);
      row.soldUsd += m.usd ?? 0;
    }
    byToken.set(m.token, row);
  }
  const ranked = [...byToken.entries()].filter(([, r]) => r.buyers.size > 0).sort((a, b) => b[1].buyers.size - a[1].buyers.size || b[1].boughtUsd - a[1].boughtUsd).slice(0, 40);
  const latest = moves.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 120);
  const mints = [...new Set([...ranked.map(([token]) => token), ...latest.map((m) => m.token)])].slice(0, 90);
  const cards: Awaited<ReturnType<typeof getTokenCards>> = {};
  await Promise.all(
    [mints.slice(0, 30), mints.slice(30, 60), mints.slice(60)].filter((group) => group.length > 0).map((group) => getTokenCards(group).then((c) => Object.assign(cards, c)).catch(orElse(undefined))),
  );
  // Swaps into a stablecoin are parking money, not a token pick.
  const bought = ranked.filter(([token]) => !pegged(cards[token]?.price)).slice(0, 30);
  const feed = latest.filter((m) => !pegged(cards[m.token]?.price)).slice(0, 80);
  const firstHour = Math.floor(since / 3_600_000) + 1;
  const byHour = Array.from({ length: hours }, (_, i) => ({ label: `${String(new Date((firstHour + i) * 3_600_000).getUTCHours()).padStart(2, "0")}:00`, up: 0, down: 0 }));
  for (const m of moves) {
    if (pegged(cards[m.token]?.price)) continue;
    const slot = byHour[Math.floor(Date.parse(m.at) / 3_600_000) - firstHour];
    if (!slot) continue;
    if (m.side === "buy") slot.up += m.usd ?? 0;
    else slot.down += m.usd ?? 0;
  }
  return {
    watched,
    hours,
    byHour,
    at: new Date().toISOString(),
    buys: bought.map(([token, r]) => ({
      token, symbol: cards[token]?.symbol ?? "Unknown", image: cards[token]?.image ?? null, price: cards[token]?.price ?? null,
      buyers: [...r.buyers.entries()].map(([wallet, b]) => ({ wallet, name: b.name, usd: b.usd })).sort((a, b) => b.usd - a.usd),
      boughtUsd: r.boughtUsd, soldUsd: r.soldUsd, sellers: r.sellers.size, lastBuyAt: r.lastBuyAt,
    })),
    feed: feed.map((m) => ({
      id: m.id, wallet: m.wallet, at: m.at, side: m.side, token: m.token, symbol: cards[m.token]?.symbol ?? "Unknown", image: cards[m.token]?.image ?? null, usd: m.usd, tx: m.tx,
      priceThen: m.priceThen, priceNow: cards[m.token]?.price ?? null,
    })),
  };
}

/** The public name CoinGecko has for a wallet, when it is among the traders read for the Traders page. */
export async function getKnownName(address: string): Promise<string | null> {
  const board = await getMemeTraders().catch(() => null);
  return board?.named.find((t) => t.wallet === address)?.name ?? null;
}

export type Overlap = { address: string; symbol: string; holders: { wallet: string; valueUsd: number }[]; totalUsd: number };

/**
 * Tokens that more than one of the given wallets holds right now, most holders first.
 * CoinGecko can take ten seconds or more over one wallet's balances. Each wallet gets nine seconds
 * here. A slow one is left out of this answer and counted in `waiting`: its report still finishes
 * in the background and is remembered, so asking again a little later has it.
 */
export async function getOverlap(wallets: string[]): Promise<{ tokens: Overlap[]; waiting: number }> {
  // null stands for "no report in time", whether it was slow or failed.
  const reports = await Promise.all(
    wallets.map((w) => Promise.race([getWalletReport(w).catch(() => null), new Promise<null>((resolve) => setTimeout(() => resolve(null), 9_000))])),
  );
  const waiting = reports.filter((r) => r === null).length;
  // With one wallet or none answered there is nothing to compare, so the caller should treat it as not loaded.
  if (wallets.length - waiting < 2 && waiting > 0) throw new Error("holdings not ready");
  const byToken = new Map<string, Overlap>();
  reports.forEach((report, i) => {
    for (const h of report?.held ?? []) {
      const row = byToken.get(h.address) ?? { address: h.address, symbol: h.symbol, holders: [], totalUsd: 0 };
      row.holders.push({ wallet: wallets[i], valueUsd: h.valueUsd });
      row.totalUsd += h.valueUsd;
      byToken.set(h.address, row);
    }
  });
  const tokens = [...byToken.values()].filter((r) => r.holders.length >= 2).sort((a, b) => b.holders.length - a.holders.length || b.totalUsd - a.totalUsd).slice(0, 12);
  return { tokens, waiting };
}

export type Winner = {
  wallet: string;
  name: string | null;
  realizedUsd: number;
  boughtUsd: number;
  soldUsd: number;
  buys: number;
  sells: number;
  /** Share of what it bought that it has not sold, 0 to 100. Null when the amounts are not on record. */
  heldPct: number | null;
};
export type Winners = { rows: Winner[]; stillIn: number; out: number; supported: boolean };

/**
 * The wallets that made the most realised profit on one token, from CoinGecko's top traders, and
 * whether each still holds some of it. CoinGecko has this only for tokens created after September 2023.
 */
export async function getTokenWinners(address: string): Promise<Winners> {
  "use cache";
  cacheLife("mood");
  type Raw = {
    address: string; name: string | null; realized_pnl_usd: string | null; total_buy_usd: string | null; total_sell_usd: string | null;
    total_buy_count: number | null; total_sell_count: number | null; total_buy_token_amount: string | null; total_sell_token_amount: string | null;
  };
  const data = await cg<unknown>(`${NET}/tokens/${address}/top_traders?traders=30&sort=realized_pnl_usd_desc&include_address_label=true`).catch(orElse(null));
  const raw = attrsOf<{ traders?: Raw[] }>(data)?.traders;
  if (!raw) return { rows: [], stillIn: 0, out: 0, supported: false };
  const rows: Winner[] = raw.map((t) => {
    const bought = num(t.total_buy_token_amount);
    const sold = num(t.total_sell_token_amount);
    return {
      wallet: t.address, name: t.name ? plain(t.name).slice(0, 24) : null, realizedUsd: num(t.realized_pnl_usd) ?? 0,
      boughtUsd: num(t.total_buy_usd) ?? 0, soldUsd: num(t.total_sell_usd) ?? 0, buys: t.total_buy_count ?? 0, sells: t.total_sell_count ?? 0,
      heldPct: bought != null && bought > 0 && sold != null ? Math.max(0, Math.min(100, ((bought - sold) / bought) * 100)) : null,
    };
  });
  const byHand = rows.filter((r) => r.buys > 0 && r.buys + r.sells <= HAND_LIMIT);
  return {
    rows: byHand.slice(0, 12),
    stillIn: byHand.filter((r) => (r.heldPct ?? 0) >= 5).length,
    out: byHand.filter((r) => r.heldPct != null && r.heldPct < 5).length,
    supported: true,
  };
}

