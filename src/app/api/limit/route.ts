import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { steadyFetch } from "@/lib/net";

const TRIGGER = "https://lite-api.jup.ag/trigger/v1";
type RawOrder = Record<string, unknown>;
const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");

/** The open limit orders of a wallet, as Jupiter keeps them. */
export async function GET(request: NextRequest) {
  const user = request.nextUrl.searchParams.get("user");
  if (!isAddress(user)) return Response.json({ error: "That is not a Solana address." }, { status: 400 });
  try {
    const res = await steadyFetch(`${TRIGGER}/getTriggerOrders?user=${user}&orderStatus=active`);
    const json = (await res.json()) as { orders?: RawOrder[] };
    if (!res.ok) return Response.json({ error: "Jupiter did not list the orders. Try again." }, { status: 502 });
    const orders = (json.orders ?? []).map((o) => ({
      key: text(o.orderKey), inputMint: text(o.inputMint), outputMint: text(o.outputMint),
      making: text(o.makingAmount), taking: text(o.takingAmount), left: text(o.remainingMakingAmount), createdAt: text(o.createdAt),
    }));
    return Response.json({ orders: orders.filter((o) => isAddress(o.key)) });
  } catch {
    return Response.json({ error: "Jupiter did not answer. Try again." }, { status: 502 });
  }
}

/** Builds the transaction that places or cancels a limit order. The wallet signs it; nothing is signed or sent here. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { action?: string; maker?: string; inputMint?: string; outputMint?: string; makingAmount?: string; takingAmount?: string; order?: string } | null;
  if (!body || !isAddress(body.maker)) return Response.json({ error: "Bad order request." }, { status: 400 });
  try {
    if (body.action === "cancel") {
      if (!isAddress(body.order)) return Response.json({ error: "Bad order request." }, { status: 400 });
      const res = await steadyFetch(`${TRIGGER}/cancelOrder`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ maker: body.maker, order: body.order, computeUnitPrice: "auto" }) });
      const json = (await res.json()) as { transaction?: string };
      if (!res.ok || !json.transaction) return Response.json({ error: "Jupiter could not build the cancel. Try again." }, { status: 422 });
      return Response.json({ transaction: json.transaction });
    }
    const whole = (v: unknown) => typeof v === "string" && /^[1-9][0-9]{0,30}$/.test(v);
    if (!isAddress(body.inputMint) || !isAddress(body.outputMint) || !whole(body.makingAmount) || !whole(body.takingAmount)) return Response.json({ error: "Bad order request." }, { status: 400 });
    const res = await steadyFetch(`${TRIGGER}/createOrder`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ inputMint: body.inputMint, outputMint: body.outputMint, maker: body.maker, payer: body.maker, params: { makingAmount: body.makingAmount, takingAmount: body.takingAmount }, computeUnitPrice: "auto" }),
    });
    const json = (await res.json()) as { transaction?: string; order?: string; error?: string; cause?: string };
    if (!res.ok || !json.transaction) return Response.json({ error: json.cause ?? json.error ?? "Jupiter could not build this order. Orders must be worth at least $5." }, { status: 422 });
    return Response.json({ transaction: json.transaction, order: json.order ?? null });
  } catch {
    return Response.json({ error: "Jupiter did not answer. Try again." }, { status: 502 });
  }
}
