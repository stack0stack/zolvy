import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { money, readPayLink, usdcText } from "@/lib/pay";
import { buildPay, PayError } from "@/lib/pay-server";
import { SITE_URL } from "@/lib/site";

/** A Solana Pay transaction request: a wallet app that scans the code asks here for the payment to sign. */
const HEADERS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Content-Type": "application/json" };
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });

export async function OPTIONS() {
  return new Response(null, { headers: HEADERS });
}

export async function GET(request: NextRequest) {
  const link = readPayLink((k) => request.nextUrl.searchParams.get(k));
  return answer({ label: link ? `${link.label} via Zolvy` : "Zolvy", icon: `${SITE_URL.replace(/\/$/, "")}/icon-512.png` });
}

export async function POST(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const link = readPayLink((k) => q.get(k));
  const token = q.get("token");
  const body = (await request.json().catch(() => null)) as { account?: string } | null;
  if (!link || !isAddress(token)) return answer({ error: "This payment link is not complete." }, 400);
  if (!isAddress(body?.account)) return answer({ error: "No wallet address came with the request." }, 400);
  try {
    const built = await buildPay(link, token, body.account);
    const what = link.item ? ` for ${link.item}` : "";
    return answer({ transaction: built.transaction, message: `Pay ${money(link.amount, link.cur)} to ${link.label}${what}. They receive ${usdcText(built.usdc)}.` });
  } catch (e) {
    if (e instanceof PayError) return answer({ error: e.message }, e.status);
    return answer({ error: "The payment could not be built. Try again." }, 502);
  }
}
