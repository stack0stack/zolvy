import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getPrices } from "@/lib/onchain";

export async function GET(request: NextRequest) {
  const addresses = (request.nextUrl.searchParams.get("addresses") ?? "").split(",").filter(isAddress);
  if (addresses.length === 0) return Response.json({ prices: {} });
  try {
    return Response.json({ prices: await getPrices(addresses) });
  } catch {
    return Response.json({ error: "Prices did not load. Try again." }, { status: 502 });
  }
}
