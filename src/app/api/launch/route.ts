import type { NextRequest } from "next/server";
import { getLaunchpad, type LaunchFilter } from "@/lib/traders";

/** The three launchpad columns, for the board to refresh itself. The limits are fixed steps, so only a few variants are ever fetched. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const filter: LaunchFilter = {};
  if (q.get("social") === "1") filter.social = true;
  if (q.get("holders") === "100") filter.holders = 100;
  if (q.get("top10") === "30") filter.top10 = 30;
  const pad = q.get("pad");
  if (pad === "launchlab" || pad === "dbc") filter.pad = pad;
  try {
    return Response.json(await getLaunchpad(filter), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The launchpad did not load." }, { status: 502 });
  }
}
