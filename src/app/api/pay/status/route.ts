import type { NextRequest } from "next/server";
import { readPayLink } from "@/lib/pay";
import { findPayment } from "@/lib/pay-server";

/** Whether the payment for a link has landed in the shop's USDC account, read from Solana. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const link = readPayLink((k) => q.get(k));
  if (!link) return Response.json({ error: "This payment link is not complete." }, { status: 400 });
  try {
    return Response.json({ paid: await findPayment(link) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The Solana network did not answer. Trying again." }, { status: 502 });
  }
}
