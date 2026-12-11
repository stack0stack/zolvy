import type { NextRequest } from "next/server";
import { resolveTicker } from "@/lib/symbols";

const TICKER = /^\$?[A-Za-z][A-Za-z0-9]{1,11}$/;

/** What up to 20 tickers ($NIO, $BONK) stand for on Solana. The browser extension uses it on X. */
export async function GET(request: NextRequest) {
  const list = [...new Set((request.nextUrl.searchParams.get("list") ?? "").split(",").map((s) => s.trim()).filter((s) => TICKER.test(s)).map((s) => s.replace(/^\$/, "").toUpperCase()))].slice(0, 20);
  const items = await Promise.all(list.map((s) => resolveTicker(s).catch(() => ({ symbol: s, address: null, name: null, source: null, sameSymbol: 0, liquidity: null, coinId: null, elsewhere: false }))));
  return Response.json({ items });
}
