import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getWalletTrades } from "@/lib/traders";

/** Latest trades of the followed wallets (up to 10, the most that can be followed), merged, newest first. */
export async function GET(request: NextRequest) {
  const addresses = (request.nextUrl.searchParams.get("addresses") ?? "").split(",").filter(isAddress).slice(0, 10);
  if (addresses.length === 0) return Response.json({ trades: [] });
  const lists = await Promise.all(addresses.map((a) => getWalletTrades(a).catch(() => null)));
  if (lists.every((l) => l === null)) return Response.json({ error: "Trades did not load. Try again." }, { status: 502 });
  const trades = lists.flatMap((l) => l ?? []).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 90);
  return Response.json({ trades });
}
