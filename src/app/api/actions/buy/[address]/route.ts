import type { NextRequest } from "next/server";
import { isAddress, SOL_MINT } from "@/lib/address";
import { runChecks } from "@/lib/checks";
import { getSolPrice } from "@/lib/coingecko";
import { getToken } from "@/lib/onchain";
import { steadyFetch } from "@/lib/net";
import { SITE_URL } from "@/lib/site";

const JUPITER = process.env.JUPITER_API_URL ?? "https://lite-api.jup.ag/swap/v1";
/** What the Solana Actions spec asks every answer to carry, so wallets and X can read it from another site. */
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.1.3",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
  "Content-Type": "application/json",
};
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });
type Context = { params: Promise<{ address: string }> };

export async function OPTIONS() {
  return new Response(null, { headers: HEADERS });
}

/** The card a wallet or X shows for "buy this token": its check result first, then three amounts and a free one. */
export async function GET(_request: NextRequest, { params }: Context) {
  const { address } = await params;
  if (!isAddress(address) || address === SOL_MINT) return answer({ message: "That is not a token that can be bought here." }, 400);
  const token = await getToken(address).catch(() => null);
  if (!token) return answer({ message: "CoinGecko has no Solana token at this address." }, 404);
  const { verdict } = runChecks(token);
  // The public address, not the one the request arrived on: behind the host's proxy that is an internal one.
  const origin = SITE_URL.replace(/\/$/, "");
  const href = (usd: string) => `${origin}/api/actions/buy/${address}?usd=${usd}`;
  return answer({
    type: "action",
    icon: token.image ?? `${origin}/icon-512.png`,
    title: `Buy ${token.symbol} after the check`,
    description: `Zolvy check: ${verdict.label}, risk score ${verdict.score} of 100. ${verdict.summary} Read all the checks at ${origin}/t/${address}`,
    label: "Buy",
    disabled: verdict.level === "walk",
    error: verdict.level === "walk" ? { message: "Zolvy's check says walk away, so this card does not offer a buy. Open the token page to read why." } : undefined,
    links: {
      actions: [
        ...["5", "20", "50"].map((usd) => ({ type: "transaction", label: `Buy $${usd}`, href: href(usd) })),
        { type: "transaction", label: "Buy", href: href("{usd}"), parameters: [{ name: "usd", label: "Dollars to spend", type: "number", required: true, min: 1, max: 2000 }] },
      ],
    },
  });
}

/** Builds the swap for the account that pressed Buy. The wallet shows it and the person signs it there. */
export async function POST(request: NextRequest, { params }: Context) {
  const { address } = await params;
  const body = (await request.json().catch(() => null)) as { account?: string } | null;
  const usd = Number(request.nextUrl.searchParams.get("usd"));
  if (!isAddress(address) || !isAddress(body?.account) || !(usd >= 1 && usd <= 2000)) return answer({ message: "Bad request. The amount must be between $1 and $2,000." }, 400);
  try {
    const [token, solPrice] = await Promise.all([getToken(address), getSolPrice()]);
    if (!token || !solPrice) return answer({ message: "The token or the SOL price did not load. Try again." }, 502);
    const { verdict } = runChecks(token);
    if (verdict.level === "walk") return answer({ message: "Zolvy's check says walk away, so this buy is not offered." }, 422);
    const lamports = Math.floor((usd / solPrice) * 1e9);
    const quoteRes = await steadyFetch(`${JUPITER}/quote?inputMint=${SOL_MINT}&outputMint=${address}&amount=${lamports}&slippageBps=100`);
    const quote = (await quoteRes.json()) as { outAmount?: string };
    if (!quoteRes.ok || !quote.outAmount) return answer({ message: "No route for this buy right now." }, 422);
    const swapRes = await steadyFetch(`${JUPITER}/swap`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ quoteResponse: quote, userPublicKey: body?.account, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true }),
    });
    const swap = (await swapRes.json()) as { swapTransaction?: string };
    if (!swapRes.ok || !swap.swapTransaction) return answer({ message: "Jupiter could not build this buy. Try again." }, 422);
    return answer({ type: "transaction", transaction: swap.swapTransaction, message: `About $${usd} of ${token.symbol}. Zolvy check: ${verdict.label}, risk ${verdict.score} of 100.` });
  } catch {
    return answer({ message: "Something did not answer. Try again." }, 502);
  }
}
