import "server-only";
import { cacheLife } from "next/cache";
import { steadyFetch } from "./net";

const BASE = "https://pro-api.coingecko.com/api/v3";

export type MarketRow = {
  key: string;
  /** Where the row leads inside Zolvy */
  href: string;
  symbol: string;
  name: string;
  image: string | null;
  price: number | null;
  change24h: number | null;
  /** 7 day price points for the sparkline, when CoinGecko returns them */
  spark?: number[];
  /** Pool money in USD, only for onchain pools */
  liquidityUsd?: number | null;
};

/** A failed CoinGecko call, with the status it answered. 0 means no answer came at all. */
export class CgError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "CgError";
  }
}

/**
 * One CoinGecko call. Calls wait their turn (sixteen at a time, so one heavy page cannot hold up
 * the others for long and a burst stays under the plan's limit per minute), a call that hangs is
 * given up on, and a failure that usually passes is tried again.
 * Some wallet endpoints are slow, so a caller can allow more time.
 */
export async function cg<T>(path: string, timeoutMs = 12_000): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is not set. Copy .env.example to .env.local and add your key.");
  const where = path.split("?")[0];
  let res: Response;
  try {
    res = await steadyFetch(`${BASE}${path}`, { headers: { "x-cg-pro-api-key": key, accept: "application/json" } }, { gate: "coingecko", max: 16, timeoutMs });
  } catch {
    throw new CgError(`CoinGecko did not answer for ${where}`, 0);
  }
  if (!res.ok) throw new CgError(`CoinGecko answered ${res.status} for ${where}`, res.status);
  try {
    return (await res.json()) as T;
  } catch {
    throw new CgError(`CoinGecko sent an answer that could not be read for ${where}`, 0);
  }
}

/**
 * For a `.catch()` around one part of a larger answer. The part becomes `fallback`, so the page
 * still shows everything else. A 404 means CoinGecko has nothing there, which is a real answer.
 * Any other failure is a fault that passes, so the whole answer is then kept for seconds instead
 * of minutes (the shortest cache life wins) and the next visitor gets a fresh try.
 */
export function orElse<T>(fallback: T): (error: unknown) => T {
  return (error) => {
    if (!(error instanceof CgError && error.status === 404)) {
      try {
        cacheLife("market");
      } catch {
        // Called outside a cached function: there is no cache life to shorten.
      }
    }
    return fallback;
  };
}

const STABLE_IDS = new Set(["tether", "usd-coin", "usds", "dai", "paypal-usd", "first-digital-usd", "ethena-usde", "usd1-wlfi", "global-dollar", "ripple-usd"]);

type CgMarket = {
  id: string; symbol: string; name: string; image: string | null; current_price: number | null;
  price_change_percentage_24h: number | null; sparkline_in_7d?: { price: number[] };
};

/** Most traded coins in the Solana ecosystem, stablecoins left out. */
export async function getHot(): Promise<MarketRow[]> {
  "use cache";
  cacheLife("market");
  const rows = await cg<CgMarket[]>("/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=30&sparkline=true");
  return rows
    .filter((r) => !STABLE_IDS.has(r.id))
    .slice(0, 12)
    .map((r) => ({
      key: r.id, href: `/c/${r.id}`, symbol: r.symbol.toUpperCase(), name: r.name, image: r.image,
      price: r.current_price, change24h: r.price_change_percentage_24h,
      spark: thin(r.sparkline_in_7d?.price),
    }));
}

type CgMover = { id: string; symbol: string; name: string; image: string | null; usd: number | null; usd_24h_change: number | null };

/** Biggest 24 hour movers among the top 1000 coins. */
export async function getMovers(): Promise<{ gainers: MarketRow[]; losers: MarketRow[] }> {
  "use cache";
  cacheLife("market");
  const data = await cg<{ top_gainers: CgMover[]; top_losers: CgMover[] }>("/coins/top_gainers_losers?vs_currency=usd&top_coins=1000");
  const map = (r: CgMover): MarketRow => ({
    key: r.id, href: `/c/${r.id}`, symbol: r.symbol.toUpperCase(), name: r.name, image: r.image, price: r.usd, change24h: r.usd_24h_change,
  });
  return { gainers: data.top_gainers.slice(0, 12).map(map), losers: data.top_losers.slice(0, 12).map(map) };
}

type CgPool = {
  id: string;
  attributes: { base_token_price_usd: string | null; name: string; reserve_in_usd: string | null; price_change_percentage: { h24: string | null } };
  relationships: { base_token: { data: { id: string } } };
};
type CgToken = { id: string; attributes: { address: string; name: string; symbol: string; image_url: string | null } };

/** Pools people are trading right now on Solana DEXes. */
export async function getSolanaTrending(): Promise<MarketRow[]> {
  "use cache";
  cacheLife("market");
  const data = await cg<{ data: CgPool[]; included?: CgToken[] }>("/onchain/networks/solana/trending_pools?include=base_token&page=1");
  const tokens = new Map((data?.included ?? []).map((t) => [t.id, t.attributes]));
  const seen = new Set<string>();
  const rows: MarketRow[] = [];
  for (const pool of rowsOf<CgPool>(data)) {
    const token = tokens.get(pool.relationships?.base_token?.data?.id);
    if (!token || seen.has(token.address)) continue;
    seen.add(token.address);
    const image = token.image_url && token.image_url.startsWith("http") ? token.image_url : null;
    rows.push({
      key: token.address, href: `/t/${token.address}`, symbol: token.symbol, name: token.name, image,
      price: num(pool.attributes.base_token_price_usd), change24h: num(pool.attributes.price_change_percentage.h24),
      liquidityUsd: num(pool.attributes.reserve_in_usd),
    });
    if (rows.length === 12) break;
  }
  return rows;
}

export async function getSolPrice(): Promise<number | null> {
  "use cache";
  cacheLife("market");
  const data = await cg<{ solana?: { usd?: number } }>("/simple/price?ids=solana&vs_currencies=usd");
  return data.solana?.usd ?? null;
}

/**
 * How many US dollars one unit of each money is worth (EUR, GBP, IDR and the rest), from CoinGecko's
 * exchange rates. CoinGecko quotes every rate against one bitcoin, so each is divided through.
 */
export async function getFiatRates(): Promise<Record<string, { name: string; usd: number }>> {
  "use cache";
  cacheLife("mood");
  const data = await cg<{ rates: Record<string, { name: string; value: number; type: string }> }>("/exchange_rates");
  const usdPerBtc = data.rates.usd?.value;
  if (!usdPerBtc) return {};
  const out: Record<string, { name: string; usd: number }> = {};
  for (const [code, r] of Object.entries(data.rates)) {
    if (r.type === "fiat" && r.value > 0) out[code] = { name: r.name, usd: usdPerBtc / r.value };
  }
  return out;
}

export type Mood = { value: number; label: string };

/** Fear and Greed index from alternative.me (not CoinGecko data). */
export async function getMood(): Promise<Mood | null> {
  "use cache";
  cacheLife("mood");
  try {
    const res = await steadyFetch("https://api.alternative.me/fng/?limit=1");
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { value: string; value_classification: string }[] };
    const first = json.data?.[0];
    return first ? { value: Number(first.value), label: first.value_classification } : null;
  } catch {
    return null;
  }
}

/** The Fear and Greed reading for each of the last 30 days, oldest first (alternative.me, not CoinGecko data). */
export async function getMoodHistory(): Promise<number[]> {
  "use cache";
  cacheLife("mood");
  try {
    const res = await steadyFetch("https://api.alternative.me/fng/?limit=30");
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { value: string }[] };
    return (json.data ?? []).map((d) => Number(d.value)).filter(Number.isFinite).reverse();
  } catch {
    return [];
  }
}

/**
 * CoinGecko does not always answer in the shape its docs show. For a token it has nothing on, a
 * call that normally returns one object returns `{ data: [] }`. These three readers turn any
 * unexpected shape into "nothing", so a page shows "No data" instead of failing.
 */
/** The list an answer carries under `data`. */
export function rowsOf<T>(res: unknown): T[] {
  const data = (res as { data?: unknown } | null | undefined)?.data;
  return Array.isArray(data) ? (data as T[]) : [];
}
/** The attributes of a single-object answer, or null. */
export function attrsOf<T>(res: unknown): T | null {
  const data = (res as { data?: unknown } | null | undefined)?.data;
  if (!data || Array.isArray(data) || typeof data !== "object") return null;
  return (data as { attributes?: T }).attributes ?? null;
}
/** An answer that is itself a list (markets, news). */
export function listOf<T>(res: unknown): T[] {
  return Array.isArray(res) ? (res as T[]) : [];
}

export function num(v: string | null | undefined): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function thin(points: number[] | undefined): number[] | undefined {
  if (!points || points.length < 2) return undefined;
  const step = Math.max(1, Math.floor(points.length / 28));
  return points.filter((_, i) => i % step === 0);
}

/** CoinGecko returns some token names with HTML entities in them. This turns them back into plain text. */
export function plain(text: string): string {
  // &amp; goes last, so "&amp;lt;" becomes the text "&lt;" and is not decoded twice into "<".
  return text.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}
