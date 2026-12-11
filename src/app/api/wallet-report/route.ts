import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getWalletReport } from "@/lib/traders";

/** Holdings and profit figures for one wallet, from CoinGecko wallet data. */
export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isAddress(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  try {
    return Response.json({ report: await getWalletReport(address) });
  } catch {
    return Response.json({ error: "Profit data did not load. Try again." }, { status: 502 });
  }
}
