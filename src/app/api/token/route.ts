import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { runChecks } from "@/lib/checks";
import { getSolPrice } from "@/lib/coingecko";
import { getToken } from "@/lib/onchain";

/** One token with its check result, for the compare and convert tools. */
export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isAddress(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  const [token, solPrice] = await Promise.all([getToken(address), getSolPrice().catch(() => null)]);
  if (!token) return Response.json({ error: "CoinGecko has no Solana token at this address." }, { status: 404 });
  const { checks, verdict } = runChecks(token);
  return Response.json({ token, verdict, checks, solPrice });
}
