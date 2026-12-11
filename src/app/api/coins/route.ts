import type { NextRequest } from "next/server";
import { getCoins } from "@/lib/markets";

/** One more page of a coin list (100 coins a page), for the More button. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const category = q.get("category");
  const order = q.get("order") === "volume_desc" ? "volume_desc" : "market_cap_desc";
  const page = Number(q.get("page") ?? "2");
  if ((category !== null && !/^[a-z0-9-]{1,80}$/.test(category)) || !Number.isInteger(page) || page < 1 || page > 50) {
    return Response.json({ error: "Bad list request." }, { status: 400 });
  }
  try {
    return Response.json({ rows: await getCoins(category, order, 100, page) });
  } catch {
    return Response.json({ error: "More coins did not load. Try again." }, { status: 502 });
  }
}
