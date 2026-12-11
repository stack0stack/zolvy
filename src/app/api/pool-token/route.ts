import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getPoolToken } from "@/lib/onchain";

/** The token a Solana pool trades. The browser extension uses it on GeckoTerminal pool pages. */
export async function GET(request: NextRequest) {
  const pool = request.nextUrl.searchParams.get("pool");
  if (!isAddress(pool)) return Response.json({ error: "That is not a pool address." }, { status: 400 });
  const address = await getPoolToken(pool).catch(() => null);
  return Response.json({ address });
}
