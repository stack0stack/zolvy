import type { NextRequest } from "next/server";
import { searchTokens } from "@/lib/onchain";

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  if (query.length < 2) return Response.json({ rows: [] });
  try {
    return Response.json({ rows: await searchTokens(query) });
  } catch {
    return Response.json({ error: "Search did not answer. Try again." }, { status: 502 });
  }
}
