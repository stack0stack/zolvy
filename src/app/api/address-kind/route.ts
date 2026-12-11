import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { addressKind } from "@/lib/address-kind";

/** What an address is, so a send form can stop money going to a token or a program instead of a wallet. */
export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isAddress(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  return Response.json({ kind: await addressKind(address) });
}
