import type { NextRequest } from "next/server";
import { markChains, suggest, suggestDefaults, suggestIndex } from "@/lib/markets";

/**
 * Search results from the first character typed. With nothing typed it answers with what is trending.
 * With ?index=1 it sends the starter list the search box matches against while a search is on its way.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 40).toLowerCase();
  try {
    // Each coin is marked with its Solana address, or as living on another chain, so the simple view can leave those out.
    if (params.get("index")) return Response.json({ results: await markChains(await suggestIndex()) });
    return Response.json({ results: await markChains(query ? await suggest(query) : await suggestDefaults()) });
  } catch {
    return Response.json({ error: "Search did not answer. Try again." }, { status: 502 });
  }
}
