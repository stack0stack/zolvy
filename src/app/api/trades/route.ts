import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getTrades } from "@/lib/onchain";

/** The latest trades of a pool, for the live order flow. */
export async function GET(request: NextRequest) {
  const pool = request.nextUrl.searchParams.get("pool");
  const token = request.nextUrl.searchParams.get("token");
  if (!isAddress(pool) || !isAddress(token)) return Response.json({ error: "Bad trades request." }, { status: 400 });
  try {
    return Response.json({ trades: (await getTrades(pool, token)).trades });
  } catch {
    return Response.json({ error: "Trades did not load. Try again." }, { status: 502 });
  }
}
