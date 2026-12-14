import type { NextRequest } from "next/server";
import { cacheLife } from "next/cache";
import { cg } from "@/lib/coingecko";
import { isCurrency } from "@/lib/pay";
import { SAVE_COINS } from "@/lib/save";


async function history(coin: string, cur: string): Promise<[number, number][]> {
  "use cache";
  cacheLife("mood");
  const data = await cg<{ prices?: [number, number][] }>(`/coins/${coin}/market_chart?vs_currency=${cur}&days=max&interval=daily`, 20_000);
  return (data.prices ?? []).filter(([, p]) => p > 0);
}

/** A coin's daily price in the chosen money over its whole life, for the savings calculator. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const coin = q.get("coin") ?? "";
  const cur = (q.get("cur") ?? "USD").toUpperCase();
  if (!SAVE_COINS.some((c) => c.id === coin) || !isCurrency(cur)) return Response.json({ error: "Pick a coin and a money from the list." }, { status: 400 });
  try {
    return Response.json({ coin, cur, prices: await history(coin, cur.toLowerCase()) });
  } catch {
    return Response.json({ error: "The price history did not load. Trying again." }, { status: 502 });
  }
}
