/**
 * Capital gains from a wallet's swaps, worked out in the browser so the method and the year change at once.
 * Every swap is a sale of what left the wallet and a buy of what arrived, both at the swap's dollar value at that moment.
 * Stablecoins count as cash: moving into or out of them is not a sale of anything else.
 */
export type TaxTrade = { id: string; at: string; tx: string; usd: number | null; from: { mint: string; amount: number | null }; to: { mint: string; amount: number | null } };
export type Method = "fifo" | "average";

export type Disposal = {
  id: string;
  at: string;
  tx: string;
  mint: string;
  amount: number;
  /** In the chosen money, at the day's rate */
  proceeds: number;
  /** Cost of the part that has a known buy, or null when none of it does */
  cost: number | null;
  /** Proceeds of the matched part less its cost */
  gain: number | null;
  /** Weighted days held for the matched part (first in, first out only) */
  days: number | null;
  /** Amount sold that no earlier buy in the history covers: moved in from elsewhere, or bought before the history starts */
  unmatched: number;
};

export const CASH = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", // USDS
]);

type Lot = { amount: number; unit: number; t: number };

export function rateFinder(rates: Record<string, number>): (iso: string) => number {
  const days = Object.keys(rates).sort();
  if (days.length === 0) return () => 1;
  return (iso) => {
    const d = iso.slice(0, 10);
    if (rates[d]) return rates[d];
    let pick = days[0];
    for (const x of days) if (x <= d) pick = x;
    return rates[pick];
  };
}

export function gains(trades: TaxTrade[], rateOn: (iso: string) => number, method: Method): { disposals: Disposal[]; unpriced: number } {
  const lots = new Map<string, Lot[]>();
  const pools = new Map<string, { amount: number; cost: number }>();
  const out: Disposal[] = [];
  let unpriced = 0;
  for (const t of trades) {
    if (t.usd == null || !(t.usd > 0)) {
      unpriced += 1;
      continue;
    }
    const value = t.usd * rateOn(t.at);
    const time = Date.parse(t.at);
    const { from, to } = t;
    if (!CASH.has(from.mint) && from.amount && from.amount > 0) {
      const amount = from.amount;
      let left = amount;
      let cost = 0;
      let ageSum = 0;
      if (method === "fifo") {
        const queue = lots.get(from.mint) ?? [];
        while (left > amount * 1e-9 && queue.length) {
          const lot = queue[0];
          const take = Math.min(lot.amount, left);
          cost += take * lot.unit;
          ageSum += take * (time - lot.t);
          lot.amount -= take;
          left -= take;
          if (lot.amount <= lot.amount * 1e-9 + 1e-12) queue.shift();
        }
      } else {
        const pool = pools.get(from.mint);
        if (pool && pool.amount > 0) {
          const take = Math.min(pool.amount, left);
          const part = pool.cost * (take / pool.amount);
          cost += part;
          pool.amount -= take;
          pool.cost -= part;
          left -= take;
        }
      }
      const matched = amount - Math.max(0, left);
      const proceeds = value;
      out.push({
        id: `${t.id}-out`, at: t.at, tx: t.tx, mint: from.mint, amount, proceeds,
        cost: matched > 0 ? cost : null,
        gain: matched > 0 ? proceeds * (matched / amount) - cost : null,
        days: method === "fifo" && matched > 0 ? ageSum / matched / 86_400_000 : null,
        unmatched: Math.max(0, left),
      });
    }
    if (!CASH.has(to.mint) && to.amount && to.amount > 0) {
      if (method === "fifo") {
        const queue = lots.get(to.mint) ?? [];
        queue.push({ amount: to.amount, unit: value / to.amount, t: time });
        lots.set(to.mint, queue);
      } else {
        const pool = pools.get(to.mint) ?? { amount: 0, cost: 0 };
        pool.amount += to.amount;
        pool.cost += value;
        pools.set(to.mint, pool);
      }
    }
  }
  return { disposals: out, unpriced };
}

export type Totals = { sales: number; proceeds: number; cost: number; gain: number; longGain: number; unmatchedSales: number; unmatchedProceeds: number };

export function totals(list: Disposal[]): Totals {
  const t: Totals = { sales: list.length, proceeds: 0, cost: 0, gain: 0, longGain: 0, unmatchedSales: 0, unmatchedProceeds: 0 };
  for (const d of list) {
    const share = d.amount > 0 ? (d.amount - d.unmatched) / d.amount : 0;
    t.proceeds += d.proceeds * share;
    t.cost += d.cost ?? 0;
    t.gain += d.gain ?? 0;
    if (d.days != null && d.days >= 365) t.longGain += d.gain ?? 0;
    if (d.unmatched > 0) {
      t.unmatchedSales += 1;
      t.unmatchedProceeds += d.proceeds * (d.unmatched / d.amount);
    }
  }
  return t;
}

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
