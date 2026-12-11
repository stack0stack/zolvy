import { rpc } from "@/lib/rpc";

/** A recent blockhash, needed to build a transaction. */
export async function POST() {
  try {
    const result = await rpc<{ value: { blockhash: string } }>("getLatestBlockhash", [{ commitment: "confirmed" }]);
    return Response.json({ blockhash: result.value.blockhash });
  } catch {
    return Response.json({ error: "The Solana network did not answer. Try again." }, { status: 502 });
  }
}
