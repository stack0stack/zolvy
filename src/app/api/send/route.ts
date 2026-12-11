import { steadyFetch } from "@/lib/net";
/** Sends an already signed transaction to Solana. Used when a wallet can sign but not send. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { transaction?: string } | null;
  const tx = body?.transaction;
  if (typeof tx !== "string" || tx.length > 4000 || !/^[A-Za-z0-9+/=]+$/.test(tx)) {
    return Response.json({ error: "Bad transaction." }, { status: 400 });
  }
  const rpc = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
  try {
    const res = await steadyFetch(rpc, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "sendTransaction", params: [tx, { encoding: "base64", maxRetries: 3 }] }),
    });
    const json = (await res.json()) as { result?: string; error?: { message?: string } };
    if (!json.result) {
      return Response.json({ error: "Solana refused the transaction. Check your balance and try again." }, { status: 422 });
    }
    return Response.json({ signature: json.result });
  } catch {
    return Response.json({ error: "The Solana network did not answer. Try again." }, { status: 502 });
  }
}
