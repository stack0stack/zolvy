import type { NextRequest } from "next/server";
import { CANDLE_FRAMES, getCoinCandles, type CandleFrame } from "@/lib/markets";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const frame = request.nextUrl.searchParams.get("frame") ?? "1h";
  if (!/^[a-z0-9-]{1,80}$/.test(id) || !(frame in CANDLE_FRAMES)) return Response.json({ error: "Bad chart request." }, { status: 400 });
  try {
    return Response.json({ candles: await getCoinCandles(id, frame as CandleFrame) });
  } catch {
    return Response.json({ error: "The chart did not load. Try again." }, { status: 502 });
  }
}
