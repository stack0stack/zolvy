import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getUsdcRates, receiverAccount } from "@/lib/pay-server";

/** How much of each money one USDC is worth (CoinGecko), and whether a shop wallet can already receive USDC. */
export async function GET(request: NextRequest) {
  const to = request.nextUrl.searchParams.get("to");
  try {
    const [rates, receiver] = await Promise.all([getUsdcRates(), isAddress(to) ? receiverAccount(to).catch(() => null) : null]);
    return Response.json({ ...rates, receiver }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "CoinGecko did not answer. Try again in a minute." }, { status: 502 });
  }
}
