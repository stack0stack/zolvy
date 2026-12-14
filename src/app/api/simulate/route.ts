import { rpc } from "@/lib/rpc";
import { explain } from "@/lib/tx-words";

type Sim = { value: { err: unknown; logs: string[] | null; unitsConsumed?: number } };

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
