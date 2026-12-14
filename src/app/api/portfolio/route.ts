import type { NextRequest } from "next/server";
import { isAddress, SOL_MINT } from "@/lib/address";
import { getSolPrice } from "@/lib/coingecko";
import { getTokenCards } from "@/lib/onchain";
import { rpc } from "@/lib/rpc";

const PROGRAMS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];
type Account = { account: { data: { parsed: { info: { mint: string; tokenAmount: { uiAmount: number | null } } } } } };

/** Everything an address holds: SOL plus tokens, each with its USD value from CoinGecko. */
export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address");
  if (!isAddress(address)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  try {
    const [sol, solPrice, ...lists] = await Promise.all([
      rpc<{ value: number }>("getBalance", [address, { commitment: "confirmed" }]),
      getSolPrice().catch(() => null),
      ...PROGRAMS.map((programId) => rpc<{ value: Account[] }>("getTokenAccountsByOwner", [address, { programId }, { encoding: "jsonParsed", commitment: "confirmed" }]).catch(() => ({ value: [] as Account[] }))),
    ]);
    const amounts = new Map<string, number>();
    for (const list of lists) {
      for (const acc of list.value) {
        const { mint, tokenAmount } = acc.account.data.parsed.info;
        if (tokenAmount.uiAmount) amounts.set(mint, (amounts.get(mint) ?? 0) + tokenAmount.uiAmount);
      }
    }
    const mints = [...amounts.keys()].slice(0, 30);
    const cards = mints.length ? await getTokenCards(mints).catch(() => ({})) : {};
    const solAmount = sol.value / 1e9;
    const holdings = [
      { address: SOL_MINT, symbol: "SOL", name: "Solana", image: null as string | null, amount: solAmount, price: solPrice, value: solPrice != null ? solAmount * solPrice : null },
      ...mints.map((mint) => {
        const card = (cards as Record<string, { symbol: string; name: string; image: string | null; price: number | null }>)[mint];
        const amount = amounts.get(mint) ?? 0;
        return {
          address: mint, symbol: card?.symbol ?? "Unknown", name: card?.name ?? "Unknown token", image: card?.image ?? null,
          amount, price: card?.price ?? null, value: card?.price != null ? amount * card.price : null,
        };
      }),
    ].sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
    const total = holdings.reduce((sum, h) => sum + (h.value ?? 0), 0);
    return Response.json({ total, holdings, hidden: Math.max(0, amounts.size - mints.length) });
  } catch {
    return Response.json({ error: "The Solana network did not answer. Try again." }, { status: 502 });
  }
}
