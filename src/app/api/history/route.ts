import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { rpc } from "@/lib/rpc";
import { getWalletTrades } from "@/lib/traders";

type Raw = { signature: string; blockTime: number | null; err: unknown };

/** The latest transactions of an address. Token swaps are named and priced from CoinGecko wallet trades. */
export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isAddress(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  try {
    const [rows, trades] = await Promise.all([rpc<Raw[]>("getSignaturesForAddress", [address, { limit: 30 }]), getWalletTrades(address).catch(() => [])]);
    const byTx = new Map(trades.map((t) => [t.tx, t]));
    return Response.json({
      items: rows.map((r) => {
        const trade = byTx.get(r.signature);
        return {
          signature: r.signature, time: r.blockTime, ok: r.err === null,
          swap: trade ? { side: trade.side, token: trade.token, symbol: trade.symbol, usd: trade.usd } : null,
        };
      }),
    });
  } catch {
    return Response.json({ error: "History did not load. Try again." }, { status: 502 });
  }
}
