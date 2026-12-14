import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { getTokenCards } from "@/lib/onchain";
import { rpc } from "@/lib/rpc";

const PROGRAMS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];
type Info = { mint: string; delegate?: string; delegatedAmount?: { uiAmountString?: string }; tokenAmount: { uiAmountString?: string } };
type Account = { pubkey: string; account: { data: { parsed: { info: Info } } } };

/** Token accounts of a wallet that another address (an app, a program or a person) is allowed to move tokens out of. */
export async function GET(request: NextRequest) {
  const owner = request.nextUrl.searchParams.get("owner");
  if (!isAddress(owner)) return Response.json({ error: "That is not a Solana wallet address." }, { status: 400 });
  try {
    const lists = await Promise.all(PROGRAMS.map((programId) => rpc<{ value: Account[] }>("getTokenAccountsByOwner", [owner, { programId }, { encoding: "jsonParsed", commitment: "confirmed" }])));
    const rows = lists.flatMap((list, i) =>
      list.value
        .filter((a) => a.account.data.parsed.info.delegate)
        .map((a) => {
          const info = a.account.data.parsed.info;
          return { account: a.pubkey, program: PROGRAMS[i], mint: info.mint, delegate: info.delegate as string, allowed: info.delegatedAmount?.uiAmountString ?? "0", held: info.tokenAmount.uiAmountString ?? "0" };
        }),
    );
    const total = lists.reduce((n, l) => n + l.value.length, 0);
    const cards = rows.length ? await getTokenCards([...new Set(rows.map((r) => r.mint))].slice(0, 30)).catch(() => ({}) as Awaited<ReturnType<typeof getTokenCards>>) : {};
    return Response.json(
      { owner, checked: total, rows: rows.map((r) => ({ ...r, symbol: cards[r.mint]?.symbol ?? "Unknown token", image: cards[r.mint]?.image ?? null })) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "The Solana network did not answer. Trying again." }, { status: 502 });
  }
}
