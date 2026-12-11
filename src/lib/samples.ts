import "server-only";
import { cacheLife } from "next/cache";
import { runChecks, sellable, type Check, type Verdict } from "./checks";
import { getToken } from "./onchain";
import { getPulse } from "./traders";

export type CheckedToken = {
  address: string; symbol: string; name: string; image: string | null; price: number | null; change24h: number | null;
  liquidity: number | null; verdict: Verdict; flagged: Check[];
};

/**
 * The checks run on the eight tokens trading most on Solana right now. Shown where a reader has
 * nothing of their own yet, so the page shows what it does instead of an empty box.
 */
export async function getTrendingChecks(): Promise<CheckedToken[]> {
  "use cache";
  cacheLife("mood");
  const rows = (await getPulse("trending")).slice(0, 8);
  const tokens = await Promise.all(rows.map((r) => getToken(r.address).catch(() => null)));
  const out: CheckedToken[] = [];
  for (const token of tokens) {
    if (!token) continue;
    const { checks, verdict } = runChecks(token);
    out.push({
      address: token.address, symbol: token.symbol, name: token.name, image: token.image, price: token.price, change24h: token.pool?.change.h24 ?? null,
      liquidity: sellable(token), verdict, flagged: checks.filter((c) => c.status === "bad" || c.status === "warn").sort((a, b) => b.points - a.points).slice(0, 3),
    });
  }
  const order = { walk: 0, slow: 1, clear: 2 } as const;
  return out.sort((a, b) => order[a.verdict.level] - order[b.verdict.level] || b.verdict.score - a.verdict.score);
}
