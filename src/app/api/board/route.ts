import type { NextRequest } from "next/server";
import { getBoard, type BoardFilter, type BoardKind } from "@/lib/traders";

const KINDS = new Set(["new", "trending", "alpha", "gainers", "active"]);
const LIMITS = ["liqMin", "ageMaxH", "volMin", "capMin", "capMax"] as const;

/** One page of a live board, with the user's limits applied. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const kind = q.get("kind") ?? "new";
  const page = Number(q.get("page") ?? "1");
  if (!KINDS.has(kind) || !Number.isInteger(page) || page < 1 || page > 10) return Response.json({ error: "Unknown board." }, { status: 400 });
  const filter: BoardFilter = {};
  for (const key of LIMITS) {
    const raw = q.get(key);
    if (raw === null || raw === "") continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 1e12) return Response.json({ error: "A filter value is not a valid number." }, { status: 400 });
    filter[key] = value;
  }
  try {
    return Response.json({ rows: await getBoard(kind as BoardKind, page, filter) });
  } catch {
    return Response.json({ error: "The board did not load. Try again." }, { status: 502 });
  }
}
