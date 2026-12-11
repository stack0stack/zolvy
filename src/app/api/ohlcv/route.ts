import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getCandles, TIMEFRAMES, type Timeframe } from "@/lib/onchain";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const pool = q.get("pool");
  const token = q.get("token");
  const tf = q.get("tf") ?? "15m";
  if (!isAddress(pool) || !isAddress(token) || !(tf in TIMEFRAMES)) {
    return Response.json({ error: "Bad chart request." }, { status: 400 });
  }
  try {
    return Response.json({ candles: await getCandles(pool, token, tf as Timeframe) });
  } catch {
    return Response.json({ error: "The chart did not load. Try again." }, { status: 502 });
  }
}
