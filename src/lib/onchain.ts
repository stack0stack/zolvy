import "server-only";
import { cacheLife } from "next/cache";
import { attrsOf, cg, listOf, num, orElse, plain, rowsOf, type MarketRow } from "./coingecko";

const NET = "/onchain/networks/solana";
const SOL_MINT = "So11111111111111111111111111111111111111112";

export type TokenDetail = {
  address: string;
  name: string;
  symbol: string;
  image: string | null;
  decimals: number;
  /** CoinGecko's id when the token is also listed as a coin there (bonk, dogwifcoin), else null */
  coinId: string | null;
  price: number | null;
  marketCap: number | null;
  fdv: number | null;
  volume24h: number | null;
  /** CoinGecko's token-wide pool money (total_reserve_in_usd), USD. Screens show sellable() from checks.ts, which the checks judge. */
  liquidity: number | null;
  totalSupply: number | null;
  /** Set for tokens that started on a launchpad such as pump.fun: how full the bonding curve is */
  launchpad: { pct: number | null; completed: boolean } | null;
  /** The token's biggest pools, largest first */
  pools: { address: string; name: string; liquidity: number | null; volume24h: number | null; createdAt: string | null }[];
  pool: {
    address: string;
    name: string;
    createdAt: string | null;
    /** Hours since the pool was created, worked out when the data was fetched */
    ageHours: number | null;
    liquidity: number | null;
    change: { m5: number | null; h1: number | null; h6: number | null; h24: number | null };
    h1: { buys: number; sells: number } | null;
    h24: { buys: number; sells: number; buyers: number; sellers: number } | null;
    volume: { m5: number | null; h1: number | null; h6: number | null; h24: number | null };
  } | null;
  info: {
    description: string | null;
    twitter: string | null;
    website: string | null;
    telegram: string | null;
    discord: string | null;
    categories: string[];
    creator: string | null;
    /** Share of supply by holder rank, in percent */
    split: { top10: number; next10: number; next20: number; rest: number } | null;
    trustScore: number | null;
    holderCount: number | null;
    top10Pct: number | null;
    mintAuthority: string | null;
    freezeAuthority: string | null;
    honeypot: string | null;
    devPct: number | null;
  } | null;
};

type PoolAttrs = {
  address: string; name: string; pool_created_at: string | null; reserve_in_usd: string | null;
  base_token_price_usd?: string | null;
  price_change_percentage?: Record<string, string | null>;
  transactions?: Record<string, { buys: number; sells: number; buyers: number; sellers: number }>;
  volume_usd?: Record<string, string | null>;
};
type TokenAttrs = {
  address: string; name: string; symbol: string; decimals: number; image_url: string | null; price_usd: string | null;
  fdv_usd: string | null; market_cap_usd: string | null; total_reserve_in_usd: string | null; volume_usd?: { h24: string | null };
  normalized_total_supply?: string | null;
  coingecko_coin_id?: string | null;
  launchpad_details?: { graduation_percentage: number | null; completed: boolean | null } | null;
};
type InfoAttrs = {
  description: string | null; twitter_handle: string | null; websites: string[] | null; gt_score: number | null;
  telegram_handle?: string | null; discord_url?: string | null; categories?: string[] | null; developer_address?: string | null;
  holders: { count: number | null; distribution_percentage: Record<string, string | null> | null } | null;
  mint_authority: string | null; freeze_authority: string | null; is_honeypot: string | null; developer_holding_percentage: string | null;
};

function img(url: string | null | undefined): string | null {
  return url && url.startsWith("http") ? url : null;
}

/** Everything the token page needs. Returns null when CoinGecko does not know the address. */
export async function getToken(address: string): Promise<TokenDetail | null> {
  "use cache";
  cacheLife("market");
  let token: { data: { attributes: TokenAttrs }; included?: { attributes: PoolAttrs }[] };
  try {
    token = await cg(`${NET}/tokens/${address}?include=top_pools`);
  } catch {
    return null;
  }
  const info = await cg<{ data: { attributes: InfoAttrs } }>(`${NET}/tokens/${address}/info`).catch(() => null);
  const a = attrsOf<TokenAttrs>(token);
  if (!a?.address) return null;
  const p = token.included?.[0]?.attributes;
  const i = attrsOf<InfoAttrs>(info);
  const dist = i?.holders?.distribution_percentage;
  const split = dist && num(dist.top_10) != null
    ? { top10: num(dist.top_10) ?? 0, next10: num(dist["11_20"]) ?? 0, next20: num(dist["21_40"]) ?? 0, rest: num(dist.rest) ?? 0 }
    : null;
  return {
    address: a.address, name: plain(a.name), symbol: plain(a.symbol), image: img(a.image_url), decimals: a.decimals,
    // Wrapped SOL is listed apart from SOL itself, whose record is the longer one.
    coinId: a.address === SOL_MINT ? "solana" : a.coingecko_coin_id || null,
    price: num(a.price_usd), marketCap: num(a.market_cap_usd), fdv: num(a.fdv_usd),
    volume24h: num(a.volume_usd?.h24), liquidity: num(a.total_reserve_in_usd), totalSupply: num(a.normalized_total_supply),
    launchpad: a.launchpad_details ? { pct: a.launchpad_details.graduation_percentage, completed: Boolean(a.launchpad_details.completed) } : null,
    pools: (token.included ?? []).map((x) => ({
      address: x.attributes.address, name: x.attributes.name, liquidity: num(x.attributes.reserve_in_usd),
      volume24h: num(x.attributes.volume_usd?.h24), createdAt: x.attributes.pool_created_at,
    })),
    pool: p
      ? {
          address: p.address, name: p.name, createdAt: p.pool_created_at,
          ageHours: p.pool_created_at ? Math.max(0, (Date.now() - Date.parse(p.pool_created_at)) / 3_600_000) : null,
          liquidity: num(p.reserve_in_usd),
          change: {
            m5: num(p.price_change_percentage?.m5), h1: num(p.price_change_percentage?.h1),
            h6: num(p.price_change_percentage?.h6), h24: num(p.price_change_percentage?.h24),
          },
          h1: p.transactions?.h1 ?? null,
          h24: p.transactions?.h24 ?? null,
          volume: { m5: num(p.volume_usd?.m5), h1: num(p.volume_usd?.h1), h6: num(p.volume_usd?.h6), h24: num(p.volume_usd?.h24) },
        }
      : null,
    info: i
      ? {
          description: i.description?.trim() || null, twitter: i.twitter_handle, website: i.websites?.find((u) => u.startsWith("https://")) ?? null,
          telegram: i.telegram_handle ?? null, discord: i.discord_url?.startsWith("https://") ? i.discord_url : null,
          categories: (i.categories ?? []).slice(0, 5), creator: i.developer_address ?? null, split,
          trustScore: i.gt_score, holderCount: i.holders?.count ?? null, top10Pct: num(dist?.top_10),
          mintAuthority: i.mint_authority, freezeAuthority: i.freeze_authority, honeypot: i.is_honeypot,
          devPct: num(i.developer_holding_percentage),
        }
      : null,
  };
}

export type Holder = { rank: number; address: string; label: string | null; pct: number | null };

export async function getTopHolders(address: string): Promise<Holder[]> {
  "use cache";
  cacheLife("market");
  type Raw = { rank: number; address: string; label: string | null; percentage: string | null };
  const data = await cg<{ data: { attributes: { holders: Raw[] } } }>(`${NET}/tokens/${address}/top_holders`).catch(() => null);
  // A token CoinGecko has no holder list for answers with `data: []`, not with an empty `holders` list.
  return (attrsOf<{ holders?: Raw[] }>(data)?.holders ?? []).slice(0, 10).map((h) => ({ rank: h.rank, address: h.address, label: h.label, pct: num(h.percentage) }));
}

export const TIMEFRAMES = {
  "1m": { unit: "minute", aggregate: 1, secs: 60 },
  "5m": { unit: "minute", aggregate: 5, secs: 300 },
  "15m": { unit: "minute", aggregate: 15, secs: 900 },
  "1h": { unit: "hour", aggregate: 1, secs: 3_600 },
  "4h": { unit: "hour", aggregate: 4, secs: 14_400 },
  "12h": { unit: "hour", aggregate: 12, secs: 43_200 },
  "1d": { unit: "day", aggregate: 1, secs: 86_400 },
} as const;
export type Timeframe = keyof typeof TIMEFRAMES;

export type Candle = { time: number; open: number; high: number; low: number; close: number; volume: number };

/** CoinGecko keeps pool candles from September 2021 on. */
export const POOL_HISTORY_START = Date.UTC(2021, 8, 1) / 1000;
/** One call returns at most 1,000 candles and at most about six months. */
const PAGE_CANDLES = 1000;
const HALF_YEAR = 180 * 86_400;

/** Up to 1,000 candles of a pool, the latest ones, or the ones before a unix time when before is set. */
export async function getCandles(pool: string, token: string, tf: Timeframe, before?: number): Promise<Candle[]> {
  "use cache";
  // Candles before a fixed time never change, so they keep for longer. The latest ones move.
  if (before) cacheLife("mood");
  else cacheLife("market");
  const { unit, aggregate } = TIMEFRAMES[tf];
  const until = before ? `&before_timestamp=${before}` : "";
  const data = await cg<{ data: { attributes: { ohlcv_list: number[][] } } }>(
    `${NET}/pools/${pool}/ohlcv/${unit}?aggregate=${aggregate}&limit=${PAGE_CANDLES}&currency=usd&token=${token}${until}`,
  );
  return (attrsOf<{ ohlcv_list?: number[][] }>(data)?.ohlcv_list ?? [])
    .map(([time, open, high, low, close, volume]) => ({ time, open, high, low, close, volume: volume ?? 0 }))
    .sort((a, b) => a.time - b.time);
}

/**
 * Every candle of a pool from its first trade to now, in the smallest candle size that draws its whole life in
 * about 1,000 candles (a pool a few hours old gets 1 minute candles, one older than 500 days daily ones).
 */
export async function getPoolHistory(pool: string, token: string): Promise<{ size: Timeframe; candles: Candle[] }> {
  const { createdAt } = await getPoolInfo(pool);
  const now = Math.floor(Date.now() / 1000);
  const start = Math.max(createdAt ?? POOL_HISTORY_START, POOL_HISTORY_START);
  const life = Math.max(now - start, 60);
  const sizes: Timeframe[] = ["1m", "5m", "15m", "1h", "4h", "12h", "1d"];
  const size = sizes.find((f) => life / TIMEFRAMES[f].secs <= PAGE_CANDLES) ?? "1d";
  // Each call reaches back 1,000 candles or six months, whichever is shorter. The older pages end on fixed
  // boundaries, so the next visit finds them in the cache and only the latest page is asked for again.
  const step = Math.min(PAGE_CANDLES * TIMEFRAMES[size].secs, HALF_YEAR);
  const base = Math.floor(now / step) * step;
  const pages = Math.max(0, Math.min(14, Math.ceil((base - start) / step)));
  const parts = await Promise.all([
    getCandles(pool, token, size),
    ...Array.from({ length: pages }, (_, i) => getCandles(pool, token, size, base - i * step)),
  ]);
  const byTime = new Map<number, Candle>();
  for (const part of parts) for (const k of part) byTime.set(k.time, k);
  return { size, candles: [...byTime.values()].sort((a, b) => a.time - b.time) };
}

export type Trade = { id: string; at: string; side: "buy" | "sell"; usd: number | null; wallet: string; tx: string };
export type Trader = { wallet: string; boughtUsd: number; soldUsd: number; trades: number };

/** Recent trades of a pool, plus the wallets that traded the most in them. */
export async function getTrades(pool: string, token: string): Promise<{ trades: Trade[]; traders: Trader[] }> {
  "use cache";
  cacheLife("market");
  type Raw = { id: string; attributes: { block_timestamp: string; tx_hash: string; tx_from_address: string; to_token_address: string; volume_in_usd: string | null } };
  const data = await cg<{ data: Raw[] }>(`${NET}/pools/${pool}/trades`).catch(() => ({ data: [] as Raw[] }));
  const trades: Trade[] = rowsOf<Raw>(data).map((t) => ({
    id: t.id, at: t.attributes.block_timestamp, side: t.attributes.to_token_address === token ? "buy" : "sell",
    usd: num(t.attributes.volume_in_usd), wallet: t.attributes.tx_from_address, tx: t.attributes.tx_hash,
  }));
  const byWallet = new Map<string, Trader>();
  for (const t of trades) {
    const row = byWallet.get(t.wallet) ?? { wallet: t.wallet, boughtUsd: 0, soldUsd: 0, trades: 0 };
    if (t.side === "buy") row.boughtUsd += t.usd ?? 0;
    else row.soldUsd += t.usd ?? 0;
    row.trades += 1;
    byWallet.set(t.wallet, row);
  }
  const traders = [...byWallet.values()].sort((a, b) => b.boughtUsd + b.soldUsd - (a.boughtUsd + a.soldUsd)).slice(0, 8);
  return { trades: trades.slice(0, 25), traders };
}

type PoolRow = { attributes: PoolAttrs; relationships: { base_token: { data: { id: string } } } };
type Included = { id: string; attributes: { address: string; name: string; symbol: string; image_url: string | null } };

function poolRows(data: { data: PoolRow[]; included?: Included[] }, limit: number): MarketRow[] {
  const tokens = new Map((data?.included ?? []).map((t) => [t.id, t.attributes]));
  const seen = new Set<string>();
  const rows: MarketRow[] = [];
  for (const pool of rowsOf<PoolRow>(data)) {
    const token = tokens.get(pool.relationships?.base_token?.data?.id);
    if (!token || seen.has(token.address)) continue;
    seen.add(token.address);
    rows.push({
      key: token.address, href: `/t/${token.address}`, symbol: plain(token.symbol), name: plain(token.name), image: img(token.image_url),
      price: num(pool.attributes.base_token_price_usd), change24h: num(pool.attributes.price_change_percentage?.h24),
      liquidityUsd: num(pool.attributes.reserve_in_usd),
    });
    if (rows.length === limit) break;
  }
  return rows;
}

/** Pools created in the last minutes on Solana. */
export async function getNewPools(): Promise<MarketRow[]> {
  "use cache";
  cacheLife("market");
  return poolRows(await cg(`${NET}/new_pools?include=base_token&page=1`), 15);
}

export async function searchTokens(query: string): Promise<MarketRow[]> {
  "use cache";
  cacheLife("market");
  return poolRows(await cg(`/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token`), 8);
}

type CgMarket = { id: string; symbol: string; name: string; image: string | null; current_price: number | null; price_change_percentage_24h: number | null };

/** Coins of one CoinGecko category, biggest first. */
export async function getCategory(category: string): Promise<MarketRow[]> {
  "use cache";
  cacheLife("market");
  const rows = await cg<CgMarket[]>(`/coins/markets?vs_currency=usd&category=${category}&order=market_cap_desc&per_page=20`);
  return listOf<CgMarket>(rows).map((r) => ({
    key: r.id, href: `/c/${r.id}`, symbol: r.symbol.toUpperCase(), name: r.name, image: r.image,
    price: r.current_price, change24h: r.price_change_percentage_24h,
  }));
}

/** Solana address of a CoinGecko coin, or null when it does not live on Solana. */
export async function getCoin(id: string): Promise<{ name: string; symbol: string; price: number | null; solanaAddress: string | null } | null> {
  "use cache";
  cacheLife("mood");
  type Raw = { name: string; symbol: string; platforms?: Record<string, string>; market_data?: { current_price?: { usd?: number } } };
  const coin = await cg<Raw>(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false&community_data=false&developer_data=false`).catch(orElse(null));
  if (!coin) return null;
  const native = id === "solana" ? "So11111111111111111111111111111111111111112" : null;
  return { name: coin.name, symbol: coin.symbol.toUpperCase(), price: coin.market_data?.current_price?.usd ?? null, solanaAddress: coin.platforms?.solana || native };
}

export type NewsItem = { title: string; url: string; image: string | null; source: string; postedAt: string };

export async function getNews(): Promise<NewsItem[]> {
  "use cache";
  cacheLife("mood");
  type Raw = { title: string; url: string; image: string | null; source_name: string; posted_at: string };
  const rows = await cg<Raw[]>("/news?page=1").catch(orElse([] as Raw[]));
  return listOf<Raw>(rows).filter((r) => typeof r.url === "string" && r.url.startsWith("https://")).map((r) => ({ title: r.title, url: r.url, image: img(r.image), source: r.source_name, postedAt: r.posted_at }));
}

/**
 * Live prices for several Solana tokens in one call (watchlist, alerts). The pool money is worked out
 * as sellable() in checks.ts does it, from the token-wide figure and the top pool, so a pool alert and
 * the watchlist read the same number as the token page.
 */
export async function getPrices(addresses: string[]): Promise<Record<string, { price: number | null; liquidity: number | null }>> {
  type Raw = {
    attributes: { address: string; price_usd: string | null; total_reserve_in_usd: string | null };
    relationships?: { top_pools?: { data?: { id: string }[] } };
  };
  type Pool = { id: string; attributes?: { reserve_in_usd?: string | null } };
  const data = await cg<{ data: Raw[]; included?: Pool[] }>(`${NET}/tokens/multi/${addresses.slice(0, 30).join(",")}?include=top_pools`);
  const pools = new Map((data?.included ?? []).map((p) => [p.id, num(p.attributes?.reserve_in_usd)]));
  return Object.fromEntries(
    rowsOf<Raw>(data).map((t) => {
      const all = num(t.attributes.total_reserve_in_usd);
      const top = t.relationships?.top_pools?.data?.[0]?.id;
      const main = top ? pools.get(top) ?? null : null;
      return [t.attributes.address, { price: num(t.attributes.price_usd), liquidity: all == null && main == null ? null : Math.max(all ?? 0, main ?? 0) }];
    }),
  );
}

export type TokenCard = { symbol: string; name: string; image: string | null; price: number | null };

/** Name, logo and price for several Solana tokens in one call (wallet holdings). */
export async function getTokenCards(addresses: string[]): Promise<Record<string, TokenCard>> {
  type Raw = { attributes: { address: string; symbol: string; name: string; image_url: string | null; price_usd: string | null } };
  const data = await cg<{ data: Raw[] }>(`${NET}/tokens/multi/${addresses.slice(0, 30).join(",")}`);
  return Object.fromEntries(
    rowsOf<Raw>(data).map((t) => [t.attributes.address, { symbol: plain(t.attributes.symbol), name: plain(t.attributes.name), image: img(t.attributes.image_url), price: num(t.attributes.price_usd) }]),
  );
}

/**
 * Number of holders over the token's whole life, oldest first: weekly counts, or daily counts for the last 30 days when
 * the token is too young for the weekly record to draw a line.
 */
export async function getHoldersHistory(address: string): Promise<{ date: string; count: number }[]> {
  "use cache";
  cacheLife("mood");
  const read = async (days: string) => {
    const data = await cg<{ data: { attributes: { token_holders_list: [string, number][] } } }>(`${NET}/tokens/${address}/holders_chart?days=${days}`).catch(orElse(null));
    return (attrsOf<{ token_holders_list?: [string, number][] }>(data)?.token_holders_list ?? [])
      .map(([date, count]) => ({ date: date.slice(0, 10), count: Number(count) }))
      .filter((p) => Number.isFinite(p.count))
      .sort((a, b) => a.date.localeCompare(b.date));
  };
  const all = await read("max");
  return all.length >= 8 ? all : read("30");
}

/** Other Solana tokens trading under the same symbol, biggest pool first. Used to warn about copycats. */
export async function getLookalikes(symbol: string, address: string): Promise<MarketRow[]> {
  const wanted = symbol.trim().toLowerCase();
  if (wanted.length < 2) return [];
  const rows = await searchTokens(symbol).catch(() => [] as MarketRow[]);
  return rows.filter((r) => r.key !== address && r.symbol.trim().toLowerCase() === wanted).sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0));
}

/** The token a pool trades, for a pool address (GeckoTerminal pages are about pools). Null when CoinGecko has no such pool. */
export async function getPoolToken(pool: string): Promise<string | null> {
  return (await getPoolInfo(pool)).token;
}

/** The token a pool trades and when the pool opened, in unix seconds. Both null when CoinGecko has no such pool. */
export async function getPoolInfo(pool: string): Promise<{ token: string | null; createdAt: number | null }> {
  "use cache";
  cacheLife("mood");
  type Raw = { data?: { attributes?: { pool_created_at?: string | null }; relationships?: { base_token?: { data?: { id?: string } } } } };
  const data = (await cg<unknown>(`${NET}/pools/${pool}`).catch(orElse(null))) as Raw | null;
  const id = data?.data?.relationships?.base_token?.data?.id;
  const opened = Date.parse(data?.data?.attributes?.pool_created_at ?? "");
  return {
    token: id?.startsWith("solana_") ? id.slice("solana_".length) : null,
    createdAt: Number.isFinite(opened) ? Math.floor(opened / 1000) : null,
  };
}
