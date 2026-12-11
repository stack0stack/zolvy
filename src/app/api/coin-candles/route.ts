import type { NextRequest } from "next/server";
import { candleTime } from "@/lib/history";
import { CANDLE_FRAMES, getCoinCandles, getCoinCandlesBefore, getCoinHistory, OLDER_FRAMES, type CandleFrame, type OlderFrame } from "@/lib/markets";

/**
 * Candles of a spot coin. frame=all is every candle CoinGecko keeps for it; 1h and 1d also take `before` (unix
 * seconds) to page back through older candles.
 */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const frame = request.nextUrl.searchParams.get("frame") ?? "all";
  const before = candleTime(request.nextUrl.searchParams.get("before"));
  const known = frame === "all" || frame in CANDLE_FRAMES;
  if (!/^[a-z0-9-]{1,80}$/.test(id) || !known || before === null || (before && !(frame in OLDER_FRAMES))) {
    return Response.json({ error: "Bad chart request." }, { status: 400 });
  }
  try {
    if (frame === "all") return Response.json({ ...(await getCoinHistory(id)), source: "coin" });
    const candles = before ? await getCoinCandlesBefore(id, frame as OlderFrame, before) : await getCoinCandles(id, frame as CandleFrame);
    return Response.json({ size: frame, source: "coin", candles });
  } catch {
    return Response.json({ error: "The chart did not load. Try again." }, { status: 502 });
  }
}
