import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { isCurrency } from "@/lib/pay";
import { getDollarRates, getTaxTrades } from "@/lib/tax";

/** A wallet's swaps with their dollar values, and what a dollar was worth in the chosen money on each day. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const address = q.get("address");
  const cur = (q.get("cur") ?? "USD").toUpperCase();
  const now = new Date().getUTCFullYear();
  const year = Number(q.get("year") ?? now);
  if (!isAddress(address)) return Response.json({ error: "That is not a Solana wallet address." }, { status: 400 });
  if (!isCurrency(cur)) return Response.json({ error: "That money is not supported." }, { status: 400 });
  if (!Number.isInteger(year) || year < 2021 || year > now) return Response.json({ error: "Pick a year from 2021 on." }, { status: 400 });
  try {
    const data = await getTaxTrades(address, year);
    const first = data.trades[0] ? Date.parse(data.trades[0].at) / 1000 : 0;
    const last = data.trades.length ? Date.parse(data.trades[data.trades.length - 1].at) / 1000 : 0;
    const rates = data.trades.length ? await getDollarRates(cur.toLowerCase(), first, last) : {};
    if (cur !== "USD" && data.trades.length && Object.keys(rates).length === 0) throw new Error("no rates");
    return Response.json({ ...data, cur, rates });
  } catch {
    return Response.json({ error: "The trade history did not load. Trying again." }, { status: 502 });
  }
}
