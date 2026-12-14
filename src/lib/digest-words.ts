import type { Digest } from "./digest";

const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${Math.abs(v).toFixed(1)}%`;

/** The week in plain sentences, worked out from the numbers. No model writes them, so they never say more than the data. */
export function digestWords(d: Digest, fmt: (usd: number) => string): string[] {
  const out: string[] = [];
  if (d.valueUsd == null) out.push("CoinGecko has no balance for this wallet yet.");
  else if (d.weekAgoUsd != null && d.weekAgoUsd > 0) {
    const change = d.valueUsd - d.weekAgoUsd;
    const p = (change / d.weekAgoUsd) * 100;
    out.push(
      Math.abs(p) < 0.5
        ? `Your wallet is worth ${fmt(d.valueUsd)}, about the same as a week ago.`
        : `Your wallet is worth ${fmt(d.valueUsd)}, ${change > 0 ? "up" : "down"} ${fmt(Math.abs(change))} (${pct(p)}) on what the same tokens were worth a week ago.`,
    );
  } else out.push(`Your wallet is worth ${fmt(d.valueUsd)}.`);
  const moved = d.holdings.filter((h) => h.weekAgoUsd != null).map((h) => ({ ...h, delta: h.valueUsd - (h.weekAgoUsd ?? 0) }));
  const up = [...moved].sort((a, b) => b.delta - a.delta)[0];
  const down = [...moved].sort((a, b) => a.delta - b.delta)[0];
  if (up && up.delta >= 1) out.push(`The biggest lift came from ${up.symbol}, which added ${fmt(up.delta)} as its price moved ${pct(up.changePct ?? 0)}.`);
  if (down && down.delta <= -1) out.push(`The biggest drag was ${down.symbol}, which took off ${fmt(Math.abs(down.delta))} (${pct(down.changePct ?? 0)}).`);
  const w = d.week;
  if (w.buys + w.sells === 0) out.push("You made no token trades this week.");
  else {
    const since = d.tradesFrom ? ` since ${new Date(`${d.tradesFrom}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" })} (the latest 1,500)` : " this week";
    out.push(`You made ${w.buys + w.sells} token trade${w.buys + w.sells === 1 ? "" : "s"}${since}: ${w.buys} buy${w.buys === 1 ? "" : "s"} for ${fmt(w.boughtUsd)} and ${w.sells} sale${w.sells === 1 ? "" : "s"} for ${fmt(w.soldUsd)}.`);
    if (w.sells > 0 && Math.abs(w.realizedUsd) >= 0.5) out.push(`Your sales ${w.realizedUsd > 0 ? "made" : "lost"} ${fmt(Math.abs(w.realizedUsd))} against what you paid.`);
  }
  if (d.unrealizedUsd != null && Math.abs(d.unrealizedUsd) >= 1) out.push(`On what you still hold, you are ${d.unrealizedUsd > 0 ? "up" : "down"} ${fmt(Math.abs(d.unrealizedUsd))} on what you paid.`);
  if (d.thin.length) {
    const total = d.thin.reduce((s, t) => s + t.valueUsd, 0);
    out.push(`Worth a look: ${fmt(total)} sits in ${d.thin.map((t) => t.symbol).slice(0, 3).join(", ")}, which ${d.thin.length === 1 ? "has" : "have"} under $50,000 in pools and can be hard to sell.`);
  }
  for (const x of d.doubled.slice(0, 2)) out.push(`${x.symbol} is worth ${x.multiple.toFixed(1)} times what you paid for it.`);
  return out;
}

