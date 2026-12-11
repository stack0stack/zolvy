export type ExitLevel = { notches: 1 | 2 | 3 | 4 | 5; label: string };

/**
 * Exit meter: how easy it is to sell again, from the money sitting in the pool.
 * First version uses pool liquidity only. A live sell quote will refine it once swaps are wired in.
 */
export function exitLevel(liquidityUsd: number | null | undefined): ExitLevel | null {
  if (liquidityUsd == null || !Number.isFinite(liquidityUsd)) return null;
  if (liquidityUsd >= 1_000_000) return { notches: 5, label: "Easy exit" };
  if (liquidityUsd >= 250_000) return { notches: 4, label: "Good exit" };
  if (liquidityUsd >= 50_000) return { notches: 3, label: "Fair exit" };
  if (liquidityUsd >= 10_000) return { notches: 2, label: "Thin exit" };
  return { notches: 1, label: "Stuck" };
}
