import "server-only";
import { cacheLife } from "next/cache";
import { SOL_MINT } from "./address";
import { getCoinDetail, suggest, type Suggestion } from "./markets";

/** What a ticker such as $NIO in a post stands for on Solana. */
export type Ticker = {
  symbol: string;
  /** The Solana token it was matched to, or null */
  address: string | null;
  name: string | null;
  /** How it was matched: the address CoinGecko lists for the coin, or the pool with the most money */
  source: "coingecko" | "pools" | null;
  /** Other Solana tokens that use the same ticker */
  sameSymbol: number;
  liquidity: number | null;
  /** The CoinGecko coin with this ticker, when there is one */
  coinId: string | null;
  /** True when the ticker belongs to a well known coin that does not live on Solana */
  elsewhere: boolean;
};

type TokenHit = Extract<Suggestion, { kind: "token" }>;
type CoinHit = Extract<Suggestion, { kind: "coin" }>;
const MIN_POOL_USD = 5_000;
/** A coin ranked this high on another chain is what people mean by its ticker, not a Solana copy. */
const BIG_COIN_RANK = 300;

/**
 * Matches a ticker to a Solana token, strictly: the same symbol only, never a near match. The coin
 * CoinGecko lists comes first; a big coin from another chain is named as such; otherwise the Solana
 * token with that symbol and the most pool money, when it has at least $5K.
 */
export async function resolveTicker(raw: string): Promise<Ticker> {
  "use cache";
  cacheLife("mood");
  const symbol = raw.replace(/^\$/, "").toUpperCase();
  const needle = symbol.toLowerCase();
  const found = await suggest(needle).catch((): Suggestion[] => []);
  const tokens = found.filter((s): s is TokenHit => s.kind === "token" && s.symbol.toLowerCase() === needle);
  const coin = found
    .filter((s): s is CoinHit => s.kind === "coin" && s.symbol.toLowerCase() === needle)
    .sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9))[0];
  const none = { symbol, address: null, source: null, liquidity: null } as const;
  if (coin) {
    const detail = await getCoinDetail(coin.id).catch(() => null);
    const listed = detail?.solanaAddress ?? null;
    if (listed && listed !== SOL_MINT) {
      return { symbol, address: listed, name: coin.name, source: "coingecko", sameSymbol: tokens.filter((t) => t.address !== listed).length, liquidity: null, coinId: coin.id, elsewhere: false };
    }
    if (coin.rank != null && coin.rank <= BIG_COIN_RANK) return { ...none, name: coin.name, sameSymbol: tokens.length, coinId: coin.id, elsewhere: true };
  }
  const best = [...tokens].sort((a, b) => (b.liquidity ?? 0) - (a.liquidity ?? 0))[0];
  if (best && (best.liquidity ?? 0) >= MIN_POOL_USD) {
    return { symbol, address: best.address, name: best.name, source: "pools", sameSymbol: tokens.length - 1, liquidity: best.liquidity, coinId: coin?.id ?? null, elsewhere: false };
  }
  return { ...none, name: coin?.name ?? null, sameSymbol: tokens.length, coinId: coin?.id ?? null, elsewhere: Boolean(coin) };
}
