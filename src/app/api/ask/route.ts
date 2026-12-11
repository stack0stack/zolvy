import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { runAgent, type Turn } from "@/lib/agent/run";

/*
 * Ask Zolvy. Takes the conversation so far and answers as a stream of lines, one JSON event per
 * line: each step as it starts and ends, the cards, then the answer. The AI key never leaves here.
 */

const WINDOW_MS = 10 * 60_000;
const PER_WINDOW = 20;
const asked = new Map<string, number[]>();

/** A few questions a minute per visitor is plenty for a person and keeps the AI allowance for everyone. */
function allowed(ip: string): boolean {
  const now = Date.now();
  const recent = (asked.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_WINDOW) {
    asked.set(ip, recent);
    return false;
  }
  recent.push(now);
  asked.set(ip, recent);
  if (asked.size > 5_000) asked.clear();
  return true;
}

export async function POST(request: NextRequest) {
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (!allowed(ip)) return Response.json({ error: "That is a lot of questions in a short time. Wait a few minutes and ask again." }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { turns?: unknown; wallet?: unknown } | null;
  const raw = Array.isArray(body?.turns) ? body.turns : [];
  const turns: Turn[] = raw
    .filter((t): t is Turn => typeof t === "object" && t !== null && ((t as Turn).role === "user" || (t as Turn).role === "assistant") && typeof (t as Turn).content === "string")
    .slice(-8)
    .map((t) => ({ role: t.role, content: t.content.slice(0, t.role === "user" ? 600 : 1_200) }));
  if (turns.length === 0 || turns[turns.length - 1].role !== "user" || !turns[turns.length - 1].content.trim()) {
    return Response.json({ error: "Ask a question first." }, { status: 400 });
  }
  const wallet = typeof body?.wallet === "string" && isAddress(body.wallet) ? body.wallet : null;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for await (const event of runAgent(turns, wallet)) {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
