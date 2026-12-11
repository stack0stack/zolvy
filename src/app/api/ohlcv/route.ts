import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { candleTime, getFullHistory } from "@/lib/history";
import { getCandles, TIMEFRAMES, type Timeframe } from "@/lib/onchain";

/**
 * Candles of one pool. tf=all is the token's whole record (see getFullHistory); any other tf is up to 1,000 candles of
 * that size, the latest ones, or the ones before `before` (unix seconds) to page back through older candles.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const pool = q.get("pool");
  const token = q.get("token");
  const tf = q.get("tf") ?? "all";
  const before = candleTime(q.get("before"));
  if (!isAddress(pool) || !isAddress(token) || !(tf === "all" || tf in TIMEFRAMES) || before === null || (tf === "all" && before)) {
    return Response.json({ error: "Bad chart request." }, { status: 400 });
  }
  try {
    if (tf === "all") return Response.json(await getFullHistory(pool, token));
    return Response.json({ size: tf, source: "pool", candles: await getCandles(pool, token, tf as Timeframe, before) });
  } catch {
    return Response.json({ error: "The chart did not load. Try again." }, { status: 502 });
  }
}
