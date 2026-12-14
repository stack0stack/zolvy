import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { rpc } from "@/lib/rpc";

const PROGRAMS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];
type Account = { pubkey: string; account: { lamports: number; data: { parsed: { info: { mint: string; tokenAmount: { amount: string } } } } } };

/** Token accounts of a wallet that hold nothing. Each one keeps a small SOL deposit locked until it is closed. */
export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isAddress(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  try {
    const lists = await Promise.all(PROGRAMS.map((programId) => rpc<{ value: Account[] }>("getTokenAccountsByOwner", [address, { programId }, { encoding: "jsonParsed", commitment: "confirmed" }]).then((r) => r.value.map((a) => ({ ...a, program: programId })))));
    const empty = lists
      .flat()
      .filter((a) => a.account.data.parsed.info.tokenAmount.amount === "0")
      .map((a) => ({ address: a.pubkey, mint: a.account.data.parsed.info.mint, program: a.program, lamports: a.account.lamports }));
    return Response.json({ accounts: empty.slice(0, 60), total: lists.flat().length, lamports: empty.reduce((sum, a) => sum + a.lamports, 0) });
  } catch {
    return Response.json({ error: "The Solana network did not answer. Try again." }, { status: 502 });
  }
}
