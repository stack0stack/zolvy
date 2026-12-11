import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { addressKind, type AddressKind } from "@/lib/address-kind";
import { runChecks, sellable } from "@/lib/checks";
import { exitLevel } from "@/lib/exit";
import { getPoolToken, getToken, type TokenDetail } from "@/lib/onchain";

/** Vanity endings that launchpads give their tokens. These go straight to CoinGecko. */
const TOKEN_ENDING = /(pump|bonk|moon|boop|bags|daos)$/i;

function answer(query: string, token: TokenDetail, via: "pool" | null) {
  const { checks, verdict } = runChecks(token);
  const money = sellable(token);
  return {
    query, via, address: token.address, found: true as const, symbol: token.symbol, name: token.name, image: token.image, price: token.price,
    change24h: token.pool?.change.h24 ?? null, liquidity: money, exit: exitLevel(money)?.label ?? null,
    holders: token.info?.holderCount ?? null, poolAgeHours: token.pool?.ageHours ?? null, marketCap: token.marketCap ?? token.fdv, verdict,
    flagged: checks.filter((c) => c.status === "bad" || c.status === "warn").sort((a, b) => b.points - a.points),
  };
}

/**
 * The answer for one address of any kind. A wallet or a program is named without asking CoinGecko,
 * which keeps the allowance for tokens; a pool address is turned into the token it trades.
 */
async function lookup(query: string) {
  const likely = TOKEN_ENDING.test(query);
  const kindCall = addressKind(query);
  let token = likely ? await getToken(query).catch(() => null) : null;
  if (token) return answer(query, token, null);
  const kind: AddressKind = await kindCall;
  if (kind === "mint" || (kind === "unknown" && !likely)) {
    token = await getToken(query).catch(() => null);
    if (token) return answer(query, token, null);
  }
  if (kind === "other" || kind === "unknown") {
    const traded = await getPoolToken(query).catch(() => null);
    token = traded ? await getToken(traded).catch(() => null) : null;
    if (token) return answer(query, token, "pool");
  }
  return { query, address: query, found: false as const, kind };
}

/** Check results for up to 12 addresses at once: the risk radar, the alert watcher and the browser extension. */
export async function GET(request: NextRequest) {
  const addresses = (request.nextUrl.searchParams.get("addresses") ?? "").split(",").filter(isAddress).slice(0, 12);
  const items = await Promise.all(addresses.map((a) => lookup(a).catch(() => ({ query: a, address: a, found: false as const, kind: "unknown" as const }))));
  return Response.json({ items });
}
