import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { rpc } from "@/lib/rpc";

const PROGRAMS = new Set(["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]);

/** What is needed to send a token: which token program it uses, its decimals, and the owner's account holding the most of it. */
export async function GET(request: NextRequest) {
  const owner = request.nextUrl.searchParams.get("owner");
  const mint = request.nextUrl.searchParams.get("mint");
  if (!isAddress(owner) || !isAddress(mint)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  try {
    type Mint = { value: { owner: string; data: { parsed?: { info?: { decimals?: number } } } } | null };
    type Account = { pubkey: string; account: { data: { parsed: { info: { tokenAmount: { amount: string } } } } } };
    const [info, accounts] = await Promise.all([
      rpc<Mint>("getAccountInfo", [mint, { encoding: "jsonParsed", commitment: "confirmed" }]),
      rpc<{ value: Account[] }>("getTokenAccountsByOwner", [owner, { mint }, { encoding: "jsonParsed", commitment: "confirmed" }]),
    ]);
    const decimals = info.value?.data.parsed?.info?.decimals;
    if (!info.value || !PROGRAMS.has(info.value.owner) || typeof decimals !== "number") {
      return Response.json({ error: "That address is not a token." }, { status: 404 });
    }
    const best = accounts.value
      .map((a) => ({ source: a.pubkey, raw: a.account.data.parsed.info.tokenAmount.amount }))
      .sort((a, b) => (BigInt(b.raw) > BigInt(a.raw) ? 1 : -1))[0];
    if (!best) return Response.json({ error: "This wallet holds none of that token." }, { status: 404 });
    return Response.json({ program: info.value.owner, decimals, source: best.source, raw: best.raw });
  } catch {
    return Response.json({ error: "The Solana network did not answer. Try again." }, { status: 502 });
  }
}
