import type { NextRequest } from "next/server";
import { COIN_RANGES, getCoinChart, type CoinRange } from "@/lib/markets";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const range = request.nextUrl.searchParams.get("range") ?? "7d";
  if (!/^[a-z0-9-]{1,80}$/.test(id) || !(range in COIN_RANGES)) return Response.json({ error: "Bad chart request." }, { status: 400 });
  try {
    return Response.json({ points: await getCoinChart(id, range as CoinRange) });
  } catch {
    return Response.json({ error: "The chart did not load. Try again." }, { status: 502 });
  }
}
