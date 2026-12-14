import { getRwaBoard } from "@/lib/rwa";

/** Tokens that follow real things, each against its reference price, with Solana pool money. */
export async function GET() {
  try {
    return Response.json(await getRwaBoard());
  } catch {
    return Response.json({ error: "The reference prices did not load. Trying again." }, { status: 502 });
  }
}
