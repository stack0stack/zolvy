import { rpc } from "@/lib/rpc";

type Sim = { value: { err: unknown; logs: string[] | null; unitsConsumed?: number } };

/** Words for the failures a reader can do something about. Anything else is reported as it came. */
function explain(err: unknown, logs: string[]): string {
  const text = `${JSON.stringify(err)} ${logs.join(" ")}`.toLowerCase();
  if (text.includes("insufficient lamports") || text.includes("insufficientfundsforfee") || text.includes("insufficient funds for fee")) return "The wallet does not hold enough SOL to pay for this and its network fee.";
  // 1 is the token program's "insufficient funds"; 6024 (0x1788) is Jupiter's.
  if (text.includes("insufficient funds") || text.includes('"custom":1}') || text.includes('"custom":6024') || text.includes("0x1788")) return "The wallet does not hold enough of what it is paying with.";
  if (text.includes("slippage") || text.includes("0x1771") || text.includes('"custom":6001')) return "The price moved past your slippage limit during the dry run. Raise slippage or try again.";
  if (text.includes("insufficientfundsforrent")) return "The wallet would be left with too little SOL to keep its accounts open.";
  if (text.includes("accountnotfound")) return "The wallet has no SOL yet, so it cannot pay a network fee.";
  if (text.includes("blockhashnotfound")) return "The transaction expired before it could be tested. Get a new quote.";
  return "The network rejected this transaction in a dry run.";
}

/**
 * Runs a transaction on the network without sending it, so a swap that would fail is caught
 * before the wallet is asked to sign and before any fee is paid.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { transaction?: string } | null;
  if (!body?.transaction || typeof body.transaction !== "string" || body.transaction.length > 4000) return Response.json({ error: "Bad request." }, { status: 400 });
  try {
    const sim = await rpc<Sim>("simulateTransaction", [body.transaction, { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true, commitment: "processed" }]);
    if (sim.value.err) return Response.json({ ok: false, reason: explain(sim.value.err, sim.value.logs ?? []) });
    return Response.json({ ok: true, units: sim.value.unitsConsumed ?? null });
  } catch {
    // A dry run that cannot be made is not a verdict. The swap goes on and the wallet shows its own preview.
    return Response.json({ ok: null });
  }
}
