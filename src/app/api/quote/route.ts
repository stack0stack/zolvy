import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { steadyFetch } from "@/lib/net";

const JUPITER = process.env.JUPITER_API_URL ?? "https://lite-api.jup.ag/swap/v1";

/** Jupiter swap quote. Amount is in the smallest unit of the input token. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const inputMint = q.get("inputMint");
  const outputMint = q.get("outputMint");
  const amount = q.get("amount") ?? "";
  const slip = Number(q.get("slippageBps") ?? "100");
  const slippage = Number.isInteger(slip) && slip >= 10 && slip <= 5000 ? slip : 100;
  if (!isAddress(inputMint) || !isAddress(outputMint) || !/^[1-9]\d{0,24}$/.test(amount)) {
    return Response.json({ error: "Bad quote request." }, { status: 400 });
  }
  try {
    const res = await steadyFetch(`${JUPITER}/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${amount}&slippageBps=${slippage}`);
    const json = await res.json();
    if (!res.ok || !json.outAmount) {
      return Response.json({ error: "No route found for this swap. The token may have too little pool money." }, { status: 422 });
    }
    return Response.json({ quote: json });
  } catch {
    return Response.json({ error: "Jupiter did not answer. Try again." }, { status: 502 });
  }
}
