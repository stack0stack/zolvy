/** The savings calculator: buying a fixed amount on a schedule (or once) and what it is worth now, from daily prices. */
export const SAVE_COINS = [
  { id: "solana", label: "Solana (SOL)" },
  { id: "bitcoin", label: "Bitcoin (BTC)" },
  { id: "ethereum", label: "Ethereum (ETH)" },
  { id: "pax-gold", label: "Gold, as PAX Gold (PAXG)" },
  { id: "jupiter-exchange-solana", label: "Jupiter (JUP)" },
  { id: "jito-governance-token", label: "Jito (JTO)" },
  { id: "raydium", label: "Raydium (RAY)" },
  { id: "pyth-network", label: "Pyth (PYTH)" },
  { id: "render-token", label: "Render (RENDER)" },
  { id: "bonk", label: "Bonk (BONK)" },
  { id: "dogwifcoin", label: "dogwifhat (WIF)" },
] as const;

export type Every = "day" | "week" | "month" | "once";

export type Plan = {
  invested: number;
  units: number;
  worth: number;
  buys: number;
  /** Average price paid per coin */
  average: number;
  /** Worth and invested after each day, for the chart */
  path: { t: number; worth: number; invested: number }[];
  /** The same total put in on the first day instead */
  lumpWorth: number;
  start: number;
};

const DAY = 86_400_000;

export function simulate(prices: [number, number][], amount: number, every: Every, start: number): Plan | null {
  const from = prices.findIndex(([t]) => t >= start);
  if (from < 0 || amount <= 0) return null;
  const days = prices.slice(from);
  let units = 0;
  let invested = 0;
  let buys = 0;
  let next = days[0][0];
  const path: Plan["path"] = [];
  for (const [t, p] of days) {
    if (t >= next && (every !== "once" || buys === 0)) {
      units += amount / p;
      invested += amount;
      buys += 1;
      if (every === "day") next = t + DAY;
      else if (every === "week") next = t + 7 * DAY;
      else if (every === "month") {
        const d = new Date(t);
        next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      } else next = Infinity;
    }
    path.push({ t, worth: units * p, invested });
  }
  const last = days[days.length - 1][1];
  return { invested, units, worth: units * last, buys, average: units > 0 ? invested / units : 0, path, lumpWorth: (invested / days[0][1]) * last, start: days[0][0] };
}
