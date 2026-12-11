import type { Suggestion } from "./markets";

/**
 * How close a row is to what was typed: lower is closer. The symbol itself, then a symbol that starts
 * with it, then a name that starts with it, then anything that merely contains it. A token with almost
 * no pool money is pushed down, because junk tokens are named after single letters and famous tickers.
 */
export function closeness(query: string, s: Suggestion): number {
  const symbol = s.symbol.toLowerCase();
  const name = s.name.toLowerCase();
  const near = symbol === query ? 0 : symbol.startsWith(query) ? 1 : name.startsWith(query) ? 2 : 3;
  return s.kind === "token" && (s.liquidity ?? 0) < 20_000 ? near + 3 : near;
}

export const keyOf = (s: Suggestion) => (s.kind === "coin" ? `c:${s.id}` : `t:${s.address}`);

/** Best match first. Among equally close rows, bigger coins and deeper pools lead. */
export function rank(query: string, rows: Suggestion[]): Suggestion[] {
  const size = (s: Suggestion) => (s.kind === "coin" ? -(s.rank ?? 100_000) : (s.liquidity ?? 0));
  return [...rows].sort((a, b) => closeness(query, a) - closeness(query, b) || (a.kind === b.kind ? size(b) - size(a) : 0));
}
