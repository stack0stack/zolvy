import "server-only";
import { cacheLife } from "next/cache";
import { cg, listOf, orElse, plain, rowsOf } from "./coingecko";
import { closeness } from "./match";

export type CoinRow = {
  id: string;
  href: string;
  rank: number | null;
  symbol: string;
  name: string;
  image: string | null;
  price: number | null;
  h1: number | null;
  h24: number | null;
  d7: number | null;
  marketCap: number | null;
  volume: number | null;
  spark?: number[];
};

type Raw = {
  id: string; symbol: string; name: string; image: string | null; current_price: number | null; market_cap: number | null;
  market_cap_rank: number | null; total_volume: number | null; price_change_percentage_24h?: number | null;
  price_change_percentage_1h_in_currency?: number | null; price_change_percentage_24h_in_currency?: number | null;
  price_change_percentage_7d_in_currency?: number | null; sparkline_in_7d?: { price: number[] };
};

function thin(points: number[] | undefined): number[] | undefined {
  if (!points || points.length < 2) return undefined;
  const step = Math.max(1, Math.floor(points.length / 24));
  return points.filter((_, i) => i % step === 0);
}

function toRow(r: Raw): CoinRow {
  return {
    id: r.id, href: `/c/${r.id}`, rank: r.market_cap_rank, symbol: r.symbol.toUpperCase(), name: r.name, image: r.image,
    price: r.current_price, h1: r.price_change_percentage_1h_in_currency ?? null,
    h24: r.price_change_percentage_24h_in_currency ?? r.price_change_percentage_24h ?? null,
    d7: r.price_change_percentage_7d_in_currency ?? null, marketCap: r.market_cap, volume: r.total_volume,
    spark: thin(r.sparkline_in_7d?.price),
  };
}

const FIELDS = "sparkline=true&price_change_percentage=1h,24h,7d";

/** Coins from CoinGecko's spot market list. Pass a category id to narrow it, or null for every coin. */
export async function getCoins(category: string | null, order: "market_cap_desc" | "volume_desc", perPage: number, page = 1): Promise<CoinRow[]> {
  "use cache";
  cacheLife("market");
  const rows = await cg<Raw[]>(`/coins/markets?vs_currency=usd${category ? `&category=${category}` : ""}&order=${order}&per_page=${perPage}&page=${page}&${FIELDS}`);
  return listOf<Raw>(rows).map(toRow);
}

/** Rows from any /coins/markets answer, in the shape every coin list uses. */
export function toCoinRows(rows: unknown): CoinRow[] {
  return listOf<Raw>(rows).map(toRow);
}

/** Biggest 24 hour risers or fallers inside a list. Coins trading under $50k a day are left out. */
export function movers(rows: CoinRow[], direction: "up" | "down", count = 25): CoinRow[] {
  const sign = direction === "up" ? 1 : -1;
  return rows
    .filter((r) => r.h24 != null && (r.volume ?? 0) >= 50_000 && r.h24 * sign > 0)
    .sort((a, b) => ((b.h24 ?? 0) - (a.h24 ?? 0)) * sign)
    .slice(0, count);
}

/** Coins added to CoinGecko most recently. */
export async function getNewListings(): Promise<CoinRow[]> {
  "use cache";
  cacheLife("mood");
  const fresh = await cg<{ id: string }[]>("/coins/list/new");
  const ids = listOf<{ id: string }>(fresh).slice(0, 40).map((c) => c.id).join(",");
  if (!ids) return [];
  const rows = await cg<Raw[]>(`/coins/markets?vs_currency=usd&ids=${ids}&order=volume_desc&per_page=40&${FIELDS}`);
  return listOf<Raw>(rows).map(toRow);
}

/** What people searched for most on CoinGecko in the last 24 hours. */
export async function getTrendingSearches(): Promise<CoinRow[]> {
  "use cache";
  cacheLife("mood");
  type Item = { item: { id: string; name: string; symbol: string; market_cap_rank: number | null; small: string | null; data?: { price?: number; price_change_percentage_24h?: { usd?: number } } } };
  const data = await cg<{ coins: Item[] }>("/search/trending");
  return (data?.coins ?? []).map(({ item }) => ({
    id: item.id, href: `/c/${item.id}`, rank: item.market_cap_rank, symbol: item.symbol.toUpperCase(), name: item.name, image: item.small,
    price: item.data?.price ?? null, h1: null, h24: item.data?.price_change_percentage_24h?.usd ?? null, d7: null, marketCap: null, volume: null,
  }));
}

export type Category = { id: string; name: string; marketCap: number | null; change24h: number | null; volume: number | null; icons: string[] };

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("mood");
  type RawCat = { id: string; name: string; market_cap: number | null; market_cap_change_24h: number | null; volume_24h: number | null; top_3_coins: string[] | null };
  const rows = await cg<RawCat[]>("/coins/categories?order=market_cap_desc");
  return rows.slice(0, 120).map((c) => ({
    id: c.id, name: c.name, marketCap: c.market_cap, change24h: c.market_cap_change_24h, volume: c.volume_24h,
    icons: (c.top_3_coins ?? []).filter((u) => u.startsWith("http")).slice(0, 3),
  }));
}

export type Global = {
  marketCap: number | null; volume: number | null; change24h: number | null;
  dominance: { symbol: string; pct: number }[]; coins: number | null; exchanges: number | null;
};

export async function getGlobal(): Promise<Global> {
  "use cache";
  cacheLife("mood");
  type RawGlobal = {
    data: {
      active_cryptocurrencies: number | null; markets: number | null; total_market_cap: Record<string, number>; total_volume: Record<string, number>;
      market_cap_percentage: Record<string, number>; market_cap_change_percentage_24h_usd: number | null;
    };
  };
  const { data } = await cg<RawGlobal>("/global");
  return {
    marketCap: data.total_market_cap.usd ?? null, volume: data.total_volume.usd ?? null, change24h: data.market_cap_change_percentage_24h_usd,
    dominance: Object.entries(data.market_cap_percentage).map(([symbol, pct]) => ({ symbol: symbol.toUpperCase(), pct })).slice(0, 8),
    coins: data.active_cryptocurrencies, exchanges: data.markets,
  };
}

/** The exchanges on Solana that CoinGecko tracks pools for. */
export async function getDexes(): Promise<{ id: string; name: string }[]> {
  "use cache";
  cacheLife("mood");
  const data = await cg<{ data: { id: string; attributes: { name: string } }[] }>("/onchain/networks/solana/dexes");
  return rowsOf<{ id: string; attributes: { name: string } }>(data).map((d) => ({ id: d.id, name: d.attributes.name }));
}

export type CoinDetail = {
  id: string; name: string; symbol: string; image: string | null; rank: number | null; price: number | null;
  h24: number | null; d7: number | null; d30: number | null; y1: number | null;
  marketCap: number | null; fdv: number | null; volume: number | null; high24h: number | null; low24h: number | null;
  ath: number | null; athChange: number | null; athDate: string | null; atl: number | null;
  circulating: number | null; totalSupply: number | null; maxSupply: number | null;
  description: string | null; homepage: string | null; categories: string[]; genesis: string | null; solanaAddress: string | null;
};

/** Plain text from a coin description that may hold HTML. Repeats until nothing changes, then drops stray brackets. */
function stripTags(html: string): string {
  let text = html;
  for (let before = ""; before !== text; ) {
    before = text;
    text = text.replace(/<[^<>]*>/g, "");
  }
  return text.replace(/[<>]/g, "").trim();
}

export async function getCoinDetail(id: string): Promise<CoinDetail | null> {
  "use cache";
  cacheLife("market");
  type RawCoin = {
    name: string; symbol: string; image?: { large?: string }; market_cap_rank: number | null; platforms?: Record<string, string>;
    description?: { en?: string }; links?: { homepage?: string[] }; categories?: (string | null)[]; genesis_date: string | null;
    market_data?: {
      current_price?: { usd?: number }; market_cap?: { usd?: number }; fully_diluted_valuation?: { usd?: number }; total_volume?: { usd?: number };
      high_24h?: { usd?: number }; low_24h?: { usd?: number }; ath?: { usd?: number }; ath_change_percentage?: { usd?: number }; ath_date?: { usd?: string };
      atl?: { usd?: number }; price_change_percentage_24h?: number; price_change_percentage_7d?: number; price_change_percentage_30d?: number;
      price_change_percentage_1y?: number; circulating_supply?: number; total_supply?: number; max_supply?: number;
    };
  };
  const coin = await cg<RawCoin>(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false&community_data=false&developer_data=false`).catch(() => null);
  if (!coin) return null;
  const m = coin.market_data ?? {};
  const text = coin.description?.en ? stripTags(coin.description.en) : undefined;
  const home = coin.links?.homepage?.find((u) => u.startsWith("https://"));
  return {
    id, name: coin.name, symbol: coin.symbol.toUpperCase(), image: coin.image?.large ?? null, rank: coin.market_cap_rank, price: m.current_price?.usd ?? null,
    h24: m.price_change_percentage_24h ?? null, d7: m.price_change_percentage_7d ?? null, d30: m.price_change_percentage_30d ?? null, y1: m.price_change_percentage_1y ?? null,
    marketCap: m.market_cap?.usd ?? null, fdv: m.fully_diluted_valuation?.usd ?? null, volume: m.total_volume?.usd ?? null,
    high24h: m.high_24h?.usd ?? null, low24h: m.low_24h?.usd ?? null, ath: m.ath?.usd ?? null, athChange: m.ath_change_percentage?.usd ?? null,
    athDate: m.ath_date?.usd ?? null, atl: m.atl?.usd ?? null, circulating: m.circulating_supply ?? null, totalSupply: m.total_supply ?? null, maxSupply: m.max_supply ?? null,
    description: text || null, homepage: home ?? null, categories: (coin.categories ?? []).filter((c): c is string => Boolean(c)).slice(0, 6), genesis: coin.genesis_date,
    solanaAddress: coin.platforms?.solana || (id === "solana" ? "So11111111111111111111111111111111111111112" : null),
  };
}

export const COIN_RANGES = { "24h": 1, "7d": 7, "30d": 30, "90d": 90, "1y": 365 } as const;
export type CoinRange = keyof typeof COIN_RANGES;

/** Price history of a coin as [unix seconds, USD] pairs. */
export async function getCoinChart(id: string, range: CoinRange): Promise<{ time: number; value: number }[]> {
  "use cache";
  cacheLife("market");
  const data = await cg<{ prices: [number, number][] }>(`/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${COIN_RANGES[range]}`);
  const out: { time: number; value: number }[] = [];
  for (const [ms, value] of data?.prices ?? []) {
    const time = Math.floor(ms / 1000);
    if (out.length === 0 || time > out[out.length - 1].time) out.push({ time, value });
  }
  return out;
}

/** Coins that do not live on Solana themselves but have a widely used wrapped version there. */
const WRAPPED: Record<string, { symbol: string; address: string }> = {
  bitcoin: { symbol: "cbBTC", address: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij" },
  ethereum: { symbol: "WETH", address: "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs" },
};

/** The Solana token to trade when someone wants exposure to this coin, if there is one. */
export function wrappedOnSolana(id: string): { symbol: string; address: string } | null {
  return WRAPPED[id] ?? null;
}

export const CANDLE_FRAMES = {
  "30m": "days=1",
  "1h": "days=7&interval=hourly",
  "4h": "days=30",
  "1d": "days=180&interval=daily",
} as const;
export type CandleFrame = keyof typeof CANDLE_FRAMES;
export type CoinCandle = { time: number; open: number; high: number; low: number; close: number };

type OhlcRow = [number, number, number, number, number];

function ohlcRows(rows: unknown): CoinCandle[] {
  const out: CoinCandle[] = [];
  for (const [ms, open, high, low, close] of listOf<OhlcRow>(rows)) {
    const time = Math.floor(ms / 1000);
    if (out.length === 0 || time > out[out.length - 1].time) out.push({ time, open, high, low, close });
  }
  return out;
}

/** Candles for a spot coin from CoinGecko's OHLC endpoint. */
export async function getCoinCandles(id: string, frame: CandleFrame): Promise<CoinCandle[]> {
  "use cache";
  cacheLife("market");
  return ohlcRows(await cg<OhlcRow[]>(`/coins/${encodeURIComponent(id)}/ohlc?vs_currency=usd&${CANDLE_FRAMES[frame]}`));
}

/** Candle sizes whose older candles can be paged back through, with the span one call covers. */
export const OLDER_FRAMES = { "1h": { interval: "hourly", span: 31 * 86_400 }, "1d": { interval: "daily", span: 180 * 86_400 } } as const;
export type OlderFrame = keyof typeof OLDER_FRAMES;

/** The candles of a coin in the span that ends just before a unix time, for paging back through 1h or 1d candles. */
export async function getCoinCandlesBefore(id: string, frame: OlderFrame, before: number): Promise<CoinCandle[]> {
  "use cache";
  // Older candles do not change, so they keep for longer than the latest ones.
  cacheLife("mood");
  const { interval, span } = OLDER_FRAMES[frame];
  const rows = await cg<OhlcRow[]>(`/coins/${encodeURIComponent(id)}/ohlc/range?vs_currency=usd&from=${before - span}&to=${before}&interval=${interval}`);
  return ohlcRows(rows).filter((k) => k.time <= before);
}

const DAY = 86_400;

/**
 * Every candle CoinGecko keeps for a coin, from its first day to now, in the smallest size that covers it all:
 * hourly for a coin younger than about 90 days, daily up to 180 days, 4 days for anything older.
 */
export async function getCoinHistory(id: string): Promise<{ size: "1h" | "1d" | "4d"; candles: CoinCandle[] }> {
  "use cache";
  cacheLife("market");
  const path = `/coins/${encodeURIComponent(id)}/ohlc?vs_currency=usd`;
  const all = ohlcRows(await cg<OhlcRow[]>(`${path}&days=max`));
  const life = all.length ? Date.now() / 1000 - all[0].time : Infinity;
  if (life < 85 * DAY) return { size: "1h", candles: ohlcRows(await cg<OhlcRow[]>(`${path}&days=90&interval=hourly`)) };
  if (life < 175 * DAY) return { size: "1d", candles: ohlcRows(await cg<OhlcRow[]>(`${path}&days=180&interval=daily`)) };
  return { size: "4d", candles: all };
}

export type ExchangeMarket = {
  exchange: string; pair: string; price: number | null; spreadPct: number | null;
  /** Dollars needed to push the price 2% up or down on this exchange: a measure of order book depth */
  depthUp: number | null; depthDown: number | null; volumeUsd: number | null; url: string | null;
};

/** Where a coin trades, most volume first, with spread and 2% depth per exchange. */
export async function getCoinMarkets(id: string): Promise<ExchangeMarket[]> {
  "use cache";
  cacheLife("market");
  type Ticker = {
    base: string; target: string; market: { name: string }; converted_last?: { usd?: number }; bid_ask_spread_percentage: number | null;
    cost_to_move_up_usd?: number | null; cost_to_move_down_usd?: number | null; converted_volume?: { usd?: number }; trade_url: string | null;
  };
  const data = await cg<{ tickers: Ticker[] }>(`/coins/${encodeURIComponent(id)}/tickers?order=volume_desc&depth=true`);
  const short = (v: string) => (v.length > 10 ? `${v.slice(0, 4)}...${v.slice(-4)}` : v);
  return (data?.tickers ?? []).slice(0, 20).map((t) => ({
    exchange: t.market.name, pair: `${short(t.base)}/${short(t.target)}`, price: t.converted_last?.usd ?? null, spreadPct: t.bid_ask_spread_percentage,
    depthUp: t.cost_to_move_up_usd ?? null, depthDown: t.cost_to_move_down_usd ?? null, volumeUsd: t.converted_volume?.usd ?? null,
    url: t.trade_url?.startsWith("https://") ? t.trade_url : null,
  }));
}

/** A coin's `solana` is its address on Solana, null when it lives on another chain only, and missing when that is not known yet. */
export type Suggestion =
  | { kind: "coin"; id: string; symbol: string; name: string; image: string | null; rank: number | null; price?: number | null; solana?: string | null }
  | { kind: "token"; address: string; symbol: string; name: string; image: string | null; price: number | null; liquidity: number | null };
type TokenSuggestion = Extract<Suggestion, { kind: "token" }>;

type SearchPools = {
  data: { attributes: { base_token_price_usd: string | null; reserve_in_usd: string | null }; relationships: { base_token: { data: { id: string } } } }[];
  included?: { id: string; attributes: { address: string; name: string; symbol: string; image_url: string | null } }[];
};
const NO_POOLS: SearchPools = { data: [], included: [] };

/** One row per token from a list of pools. A token with several pools keeps the one holding the most money. */
function tokensOf(pools: SearchPools): TokenSuggestion[] {
  const tokens = new Map((pools?.included ?? []).map((t) => [t.id, t.attributes]));
  const byAddress = new Map<string, TokenSuggestion>();
  for (const p of rowsOf<SearchPools["data"][number]>(pools)) {
    const t = tokens.get(p.relationships?.base_token?.data?.id);
    if (!t) continue;
    const price = Number(p.attributes.base_token_price_usd);
    const liquidity = Number(p.attributes.reserve_in_usd);
    const known = byAddress.get(t.address);
    if (known && (known.liquidity ?? 0) >= (Number.isFinite(liquidity) ? liquidity : 0)) continue;
    byAddress.set(t.address, {
      kind: "token", address: t.address, symbol: plain(t.symbol), name: plain(t.name), image: t.image_url?.startsWith("http") ? t.image_url : null,
      price: Number.isFinite(price) ? price : null, liquidity: Number.isFinite(liquidity) ? liquidity : null,
    });
  }
  return [...byAddress.values()];
}

/** Search: spot coins and Solana tokens that match what was typed, from the first letter. Closest spelling first. */
export async function suggest(query: string): Promise<Suggestion[]> {
  "use cache";
  cacheLife("market");
  type Coin = { id: string; name: string; symbol: string; market_cap_rank: number | null; thumb: string | null };
  const q = encodeURIComponent(query);
  const [coins, pools] = await Promise.all([
    cg<{ coins: Coin[] }>(`/search?query=${q}`).catch(() => ({ coins: [] as Coin[] })),
    cg<SearchPools>(`/onchain/search/pools?query=${q}&network=solana&include=base_token`).catch(orElse(NO_POOLS)),
  ]);
  const coinRows = (coins?.coins ?? [])
    .slice(0, 60)
    .map((c, i) => ({ row: { kind: "coin", id: c.id, symbol: c.symbol.toUpperCase(), name: c.name, image: c.thumb?.startsWith("http") ? c.thumb : null, rank: c.market_cap_rank } as Suggestion, i }))
    .sort((a, b) => closeness(query, a.row) - closeness(query, b.row) || a.i - b.i)
    .slice(0, 10)
    .map(({ row }) => row);
  const tokenRows = tokensOf(pools)
    .sort((a, b) => closeness(query, a) - closeness(query, b) || (b.liquidity ?? 0) - (a.liquidity ?? 0))
    .slice(0, 12);
  return [...coinRows, ...tokenRows];
}

/**
 * Every coin that lives on Solana, by CoinGecko id, with its Solana address, read from the full coin list and kept for
 * ten minutes. Search uses it to tell a Solana coin from a coin of the same name on another chain.
 */
async function solanaCoins(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("mood");
  type Listed = { id: string; platforms?: Record<string, string | null> };
  const list = listOf<Listed>(await cg<Listed[]>("/coins/list?include_platform=true", 30_000).catch(orElse(null)));
  const out: Record<string, string> = { solana: "So11111111111111111111111111111111111111112" };
  for (const c of list) if (c.platforms?.solana) out[c.id] = c.platforms.solana;
  return out;
}

/**
 * Marks each coin in a list of suggestions with where it lives (see Suggestion). The coin list is big, so a search waits
 * at most a moment for it; until it has arrived the coins are left unmarked and every one is shown.
 */
export async function markChains(rows: Suggestion[]): Promise<Suggestion[]> {
  const known = await Promise.race([solanaCoins().catch(() => null), new Promise<null>((done) => setTimeout(() => done(null), 1500))]);
  if (!known || Object.keys(known).length < 2) return rows;
  return rows.map((s) => (s.kind === "coin" ? { ...s, solana: known[s.id] ?? null } : s));
}

/** What to list before anything is typed: the Solana tokens trading most right now and the coins people search for most. */
export async function suggestDefaults(): Promise<Suggestion[]> {
  "use cache";
  cacheLife("mood");
  const [pools, coins] = await Promise.all([
    cg<SearchPools>("/onchain/networks/solana/trending_pools?include=base_token&page=1").catch(orElse(NO_POOLS)),
    getTrendingSearches().catch(orElse([] as CoinRow[])),
  ]);
  return [
    ...tokensOf(pools).slice(0, 8),
    ...coins.slice(0, 8).map((c): Suggestion => ({ kind: "coin", id: c.id, symbol: c.symbol, name: c.name, image: c.image?.startsWith("http") ? c.image : null, rank: c.rank, price: c.price })),
  ];
}

/**
 * A starter list the browser fetches once: the 250 biggest coins and the Solana tokens trading most.
 * The search box matches against it on every key press, so the first letters answer with no wait
 * while the full search is still on its way.
 */
export async function suggestIndex(): Promise<Suggestion[]> {
  "use cache";
  cacheLife("mood");
  type Market = { id: string; symbol: string; name: string; image: string | null; current_price: number | null; market_cap_rank: number | null };
  const solana = "/onchain/pools/megafilter?networks=solana&include=base_token&reserve_in_usd_min=50000";
  const [coins, busy, busy2, trending] = await Promise.all([
    cg<Market[]>("/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1").catch(orElse([] as Market[])),
    cg<SearchPools>(`${solana}&sort=h24_volume_usd_desc&page=1`).catch(orElse(NO_POOLS)),
    cg<SearchPools>(`${solana}&sort=h24_volume_usd_desc&page=2`).catch(orElse(NO_POOLS)),
    cg<SearchPools>("/onchain/networks/solana/trending_pools?include=base_token&page=1").catch(orElse(NO_POOLS)),
  ]);
  const tokens = [...new Map([...tokensOf(busy), ...tokensOf(busy2), ...tokensOf(trending)].map((t) => [t.address, t])).values()];
  return [
    ...listOf<Market>(coins).map((c): Suggestion => ({ kind: "coin", id: c.id, symbol: c.symbol.toUpperCase(), name: c.name, image: c.image?.startsWith("http") ? c.image : null, rank: c.market_cap_rank, price: c.current_price })),
    ...tokens,
  ];
}

export type Treasury = {
  coin: string;
  totalHoldings: number | null;
  totalValueUsd: number | null;
  companies: { name: string; symbol: string; country: string | null; holdings: number; valueUsd: number | null; paidUsd: number | null; supplyPct: number | null }[];
};

/** Listed companies that hold a coin on their balance sheet, biggest holder first. */
export async function getTreasury(coin: "bitcoin" | "ethereum" | "solana"): Promise<Treasury> {
  "use cache";
  cacheLife("mood");
  type Raw = {
    total_holdings?: number; total_value_usd?: number;
    companies?: { name: string; symbol: string; country: string | null; total_holdings: number; total_entry_value_usd: number | null; total_current_value_usd: number | null; percentage_of_total_supply: number | null }[];
  };
  const data = await cg<Raw>(`/companies/public_treasury/${coin}`);
  return {
    coin,
    totalHoldings: data?.total_holdings ?? null,
    totalValueUsd: data?.total_value_usd ?? null,
    companies: (data?.companies ?? []).map((c) => ({
      name: c.name, symbol: (c.symbol ?? "").replace(/\.[A-Z]+$/, ""), country: c.country, holdings: c.total_holdings,
      valueUsd: c.total_current_value_usd, paidUsd: c.total_entry_value_usd && c.total_entry_value_usd > 0 ? c.total_entry_value_usd : null, supplyPct: c.percentage_of_total_supply,
    })),
  };
}

