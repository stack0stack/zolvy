import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getDigest } from "@/lib/digest";

/** A wallet's last seven days in numbers: worth, what moved it, trades, open profit and what is worth a look. */
export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isAddress(address)) return Response.json({ error: "That is not a Solana wallet address." }, { status: 400 });
  try {
    return Response.json(await getDigest(address));
  } catch {
    return Response.json({ error: "The wallet data did not load. Trying again." }, { status: 502 });
  }
}
