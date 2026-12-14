import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { readPayLink } from "@/lib/pay";
import { PayError, quotePay } from "@/lib/pay-server";

/** What paying a link with one token costs: the live rate, the exact swap and the liquidity check. Nothing is built here. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const link = readPayLink((k) => q.get(k));
  const token = q.get("token");
  if (!link || !isAddress(token)) return Response.json({ error: "This payment link is not complete." }, { status: 400 });
  try {
    return Response.json(await quotePay(link, token), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof PayError) return Response.json({ error: e.message }, { status: e.status });
    return Response.json({ error: "The price did not load. Try again." }, { status: 502 });
  }
}
