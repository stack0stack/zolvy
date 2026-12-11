import type { NextRequest } from "next/server";
import { getPulse, type PulseKind } from "@/lib/traders";

const KINDS = new Set(["new", "trending", "alpha"]);

export async function GET(request: NextRequest) {
  const kind = request.nextUrl.searchParams.get("kind") ?? "new";
  if (!KINDS.has(kind)) return Response.json({ error: "Unknown board." }, { status: 400 });
  try {
    return Response.json({ rows: await getPulse(kind as PulseKind) });
  } catch {
    return Response.json({ error: "The board did not load. Try again." }, { status: 502 });
  }
}
