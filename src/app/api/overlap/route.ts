import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getOverlap } from "@/lib/traders";

/** Tokens held by more than one of up to 10 wallets. `waiting` counts wallets whose holdings were still on their way. */
export async function GET(request: NextRequest) {
  const wallets = [...new Set((request.nextUrl.searchParams.get("addresses") ?? "").split(",").filter(isAddress))].slice(0, 10);
  if (wallets.length < 2) return Response.json({ tokens: [], waiting: 0 });
  try {
    return Response.json(await getOverlap(wallets));
  } catch {
    // 503, not a hard failure: the reports are still being fetched and the next ask is likely to have them.
    return Response.json({ error: "Holdings are still on their way. Try again." }, { status: 503 });
  }
}
