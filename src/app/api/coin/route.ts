import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { runChecks } from "@/lib/checks";
import { getSolPrice } from "@/lib/coingecko";
import { getCoinDetail } from "@/lib/markets";
import { getToken } from "@/lib/onchain";

/**
 * One spot coin with its market numbers, for the compare and convert tools. A coin that lives on
 * Solana is answered as its Solana token instead, so it comes with the checks and a risk score.
 */
export async function GET(request: NextRequest) {
  const id = (request.nextUrl.searchParams.get("id") ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{1,80}$/.test(id)) return Response.json({ error: "That is not a coin id." }, { status: 400 });
  const [coin, solPrice] = await Promise.all([getCoinDetail(id), getSolPrice().catch(() => null)]);
  if (!coin) return Response.json({ error: "CoinGecko has no coin with that id." }, { status: 404 });
  if (isAddress(coin.solanaAddress)) {
    const token = await getToken(coin.solanaAddress).catch(() => null);
    if (token) return Response.json({ kind: "token", token, ...runChecks(token), solPrice });
  }
  return Response.json({ kind: "coin", coin: { ...coin, description: null }, solPrice });
}
