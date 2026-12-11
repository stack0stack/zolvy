import { getHotTraders } from "@/lib/traders";

/** A short list of active, non-bot traders to suggest. */
export async function GET() {
  try {
    const traders = (await getHotTraders()).filter((t) => !t.busy).slice(0, 6);
    return Response.json({ traders });
  } catch {
    return Response.json({ error: "Traders did not load. Try again." }, { status: 502 });
  }
}
