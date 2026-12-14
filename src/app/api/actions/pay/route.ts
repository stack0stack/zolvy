import type { NextRequest } from "next/server";
import { isAddress, SOL_MINT } from "@/lib/address";
import { money, payQuery, readPayLink, USDC_MINT, usdcRaw, usdcText } from "@/lib/pay";
import { buildPay, getUsdcRates, PayError } from "@/lib/pay-server";
import { SITE_URL } from "@/lib/site";

/** A payment link as a Blink: X and wallets show the price and pay buttons, and any token can pay. */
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
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

export async function OPTIONS() {
  return new Response(null, { headers: HEADERS });
}

export async function GET(request: NextRequest) {
  const link = readPayLink((k) => request.nextUrl.searchParams.get(k));
  if (!link) return answer({ message: "This payment link is not complete." }, 400);
  const origin = SITE_URL.replace(/\/$/, "");
  const open = link.amount === 0;
  // A tip jar asks the payer for the amount: it leaves the link's own amount out and adds it as a parameter.
  const query = new URLSearchParams(payQuery(link));
  if (open) query.delete("amount");
  const base = `${origin}/api/actions/pay?${query.toString()}${open ? "&amount={amount}" : ""}`;
  const amountParam = open ? [{ name: "amount", label: `Amount in ${link.cur}`, required: true }] : [];
  const rate = (await getUsdcRates().catch(() => ({ rates: {} as Record<string, number> }))).rates[link.cur];
  const now = rate && !open ? ` That is ${usdcText(usdcRaw(link.amount, rate, link.tag))} at CoinGecko's rate right now.` : "";
  return answer({
    type: "action",
    icon: `${origin}/icon-512.png`,
    title: open ? `Pay ${link.label} any amount` : `Pay ${money(link.amount, link.cur)} to ${link.label}`,
    description: `${link.item ? `For ${link.item}. ` : ""}Pay with any Solana token you hold${open ? `, in ${link.cur}` : ""}. ${link.label} receives USDC.${now} A token with too little pool money is refused before you sign.`,
    label: "Pay",
    links: {
      actions: [
        { type: "transaction", label: "Pay with SOL", href: `${base}&token=${SOL_MINT}`, ...(open ? { parameters: amountParam } : {}) },
        { type: "transaction", label: "Pay with USDC", href: `${base}&token=${USDC_MINT}`, ...(open ? { parameters: amountParam } : {}) },
        ...(open ? [] : [{ type: "transaction", label: "Pay with BONK", href: `${base}&token=${BONK}` }]),
        { type: "transaction", label: "Pay", href: `${base}&token={token}`, parameters: [...amountParam, { name: "token", label: "Any token address", required: true }] },
      ],
    },
  });
}

export async function POST(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const link = readPayLink((k) => q.get(k));
  const token = q.get("token")?.trim();
  const body = (await request.json().catch(() => null)) as { account?: string } | null;
  if (!link) return answer({ message: "This payment link is not complete." }, 400);
  if (!(link.amount > 0)) return answer({ message: "Enter an amount above zero." }, 400);
  if (!isAddress(token)) return answer({ message: "That is not a Solana token address." }, 400);
  if (!isAddress(body?.account)) return answer({ message: "No wallet address came with the request." }, 400);
  try {
    const built = await buildPay(link, token, body.account);
    return answer({ type: "transaction", transaction: built.transaction, message: `Paying ${money(link.amount, link.cur)} with ${built.symbol}. ${link.label} receives ${usdcText(built.usdc)}.` });
  } catch (e) {
    return answer({ message: e instanceof PayError ? e.message : "The payment could not be built. Try again." }, e instanceof PayError ? e.status : 502);
  }
}
