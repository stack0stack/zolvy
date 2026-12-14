import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { rpc } from "@/lib/rpc";

/**
 * SOL balance of an address, or with ?mint= the balance of one token.
 * Read through the server so the RPC URL (and any key in it) stays private.
 */
export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");
  const mint = request.nextUrl.searchParams.get("mint");
  if (!isAddress(address) || (mint !== null && !isAddress(mint))) {
    return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  }
  try {
    if (!mint) {
      const result = await rpc<{ value: number }>("getBalance", [address, { commitment: "confirmed" }]);
      return Response.json({ lamports: result.value });
    }
    type Account = { account: { data: { parsed: { info: { tokenAmount: { amount: string; decimals: number } } } } } };
    const result = await rpc<{ value: Account[] }>("getTokenAccountsByOwner", [address, { mint }, { encoding: "jsonParsed", commitment: "confirmed" }]);
    let raw = BigInt(0);
    let decimals = 0;
    for (const acc of result.value) {
      raw += BigInt(acc.account.data.parsed.info.tokenAmount.amount);
      decimals = acc.account.data.parsed.info.tokenAmount.decimals;
    }
    return Response.json({ raw: raw.toString(), decimals });
  } catch {
    return Response.json({ error: "The Solana network did not answer. Try again." }, { status: 502 });
  }
}
