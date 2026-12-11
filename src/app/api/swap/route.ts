import { isAddress } from "@/lib/address";
import { steadyFetch } from "@/lib/net";

const JUPITER = process.env.JUPITER_API_URL ?? "https://lite-api.jup.ag/swap/v1";

/** Builds the swap transaction for the user's wallet to sign. Nothing is signed or sent here. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { quote?: unknown; userPublicKey?: string; priority?: string } | null;
  if (!body?.quote || typeof body.quote !== "object" || !isAddress(body.userPublicKey)) {
    return Response.json({ error: "Bad swap request." }, { status: 400 });
  }
  // A higher priority pays the network a little more so the swap lands sooner when Solana is busy.
  const fee =
    body.priority === "fast"
      ? { prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: "high" } } }
      : body.priority === "turbo"
        ? { prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 4_000_000, priorityLevel: "veryHigh" } } }
        : {};
  try {
    const res = await steadyFetch(`${JUPITER}/swap`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ quoteResponse: body.quote, userPublicKey: body.userPublicKey, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true, ...fee }),
    });
    const json = (await res.json()) as { swapTransaction?: string };
    if (!res.ok || !json.swapTransaction) {
      return Response.json({ error: "Jupiter could not build this swap. Get a new quote and try again." }, { status: 422 });
    }
    return Response.json({ transaction: json.swapTransaction });
  } catch {
    return Response.json({ error: "Jupiter did not answer. Try again." }, { status: 502 });
  }
}
