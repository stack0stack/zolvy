import "server-only";
import { getCoinHistory } from "./markets";
import { getPoolHistory, getPoolInfo, getToken, POOL_HISTORY_START, type Candle } from "./onchain";

export type FullHistory = { size: string; source: "pool" | "coin"; candles: Candle[] };

const MONTH = 30 * 86_400;

/** Reads a `before` query value: undefined when absent, null when it is not a unix time a candle could have. */
export function candleTime(value: string | null): number | null | undefined {
  if (value == null) return undefined;
  const n = Number(value);
  return Number.isInteger(n) && n > 1_500_000_000 && n < 4_000_000_000 ? n : null;
}

/**
 * A token's whole price record. A token CoinGecko also lists as a coin often traded long before this pool opened
 * (BONK from December 2022, its biggest pool from 2026), so the coin's own record is used when it reaches back more
 * than a month further. Any other token gets every candle of the pool from its first trade.
 */
export async function getFullHistory(pool: string, token: string): Promise<FullHistory> {
  const [detail, info] = await Promise.all([getToken(token).catch(() => null), getPoolInfo(pool)]);
  const opened = Math.max(info.createdAt ?? POOL_HISTORY_START, POOL_HISTORY_START);
  if (detail?.coinId) {
    const coin = await getCoinHistory(detail.coinId).catch(() => null);
    if (coin && coin.candles.length > 1 && coin.candles[0].time < opened - MONTH) {
      return { size: coin.size, source: "coin", candles: coin.candles.map((k) => ({ ...k, volume: 0 })) };
    }
  }
  return { ...(await getPoolHistory(pool, token)), source: "pool" };
}
