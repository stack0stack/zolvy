import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getPnlCalendar } from "@/lib/traders";

/** Realised profit per day for up to 8 wallets. */
export async function GET(request: NextRequest) {
  const addresses = (request.nextUrl.searchParams.get("addresses") ?? "").split(",").filter(isAddress).slice(0, 8);
  if (addresses.length === 0) return Response.json({ wallets: [] });
  const wallets = await Promise.all(addresses.map((a) => getPnlCalendar(a).catch(() => null)));
  if (wallets.every((w) => w === null)) return Response.json({ error: "Profit data did not load. Try again." }, { status: 502 });
  return Response.json({ wallets: wallets.filter((w) => w !== null) });
}
