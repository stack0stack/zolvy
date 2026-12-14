"use client";

import { useMemo, useState } from "react";
import { money } from "@/lib/pay";
import { SAVE_COINS, simulate, type Every } from "@/lib/save";
import { MoneySelect, useLocalMoney } from "./local-money";
import { PoweredBy } from "./powered-by";
import { StillTrying, useLoad } from "./use-load";

const FIELD = "mt-1 min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 text-base outline-none focus-visible:border-brand-text";
const yearsAgo = (years: number) => Date.now() - years * 365.25 * 86_400_000;
const SINCE = [
  { years: 1, label: "1 year ago" },
  { years: 2, label: "2 years ago" },
  { years: 3, label: "3 years ago" },
  { years: 5, label: "5 years ago" },
  { years: 0, label: "Its first day" },
];
const EVERY: { id: Every; label: string }[] = [
  { id: "week", label: "Every week" },
  { id: "month", label: "Every month" },
  { id: "day", label: "Every day" },
  { id: "once", label: "Once, at the start" },
];

/** Two lines on one scale: what the savings were worth, and what was put in. Drawn in SVG, no chart library. */
function PlanChart({ path, cur }: { path: { t: number; worth: number; invested: number }[]; cur: string }) {
  const W = 640;
  const H = 200;
  const step = Math.max(1, Math.floor(path.length / 320));
  const pts = path.filter((_, i) => i % step === 0 || i === path.length - 1);
  const top = Math.max(...pts.map((p) => Math.max(p.worth, p.invested)), 1);
  const x = (i: number) => (i / Math.max(pts.length - 1, 1)) * W;
  const y = (v: number) => H - (v / top) * (H - 8) - 4;
  const line = (key: "worth" | "invested") => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join("");
  const last = pts[pts.length - 1];
  return (
    <figure className="mt-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[200px] w-full" preserveAspectRatio="none" role="img" aria-label={`Savings worth ${money(last.worth, cur)} against ${money(last.invested, cur)} put in`}>
        <path d={line("invested")} fill="none" stroke="var(--muted)" strokeWidth="2" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
        <path d={line("worth")} fill="none" stroke="var(--brand-text)" strokeWidth="2.5" className="draw" pathLength={1} vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-4 text-[13px] text-muted">
        <span className="flex items-center gap-1.5"><i className="h-0.5 w-5 rounded bg-brand-text" /> What it was worth</span>
        <span className="flex items-center gap-1.5"><i className="h-0.5 w-5 rounded border-t-2 border-dashed border-muted" /> What you put in</span>
      </figcaption>
    </figure>
  );
}

export function SavePlan() {
  const { cur, setCur } = useLocalMoney();
  const [coin, setCoin] = useState<string>("solana");
  const [amount, setAmount] = useState("25");
  const [every, setEvery] = useState<Every>("week");
  const [years, setYears] = useState(2);
  const load = useLoad<{ coin: string; cur: string; prices: [number, number][] }>(`/api/save?coin=${coin}&cur=${cur}`);
  const data = load.data && load.data.coin === coin && load.data.cur === cur ? load.data : null;
  const value = Number(amount.replace(",", "."));
  const plan = useMemo(() => {
    if (!data || !(value > 0)) return null;
    const start = years === 0 ? 0 : yearsAgo(years);
    return simulate(data.prices, value, every, start);
  }, [data, value, every, years]);
  const name = SAVE_COINS.find((c) => c.id === coin)?.label ?? coin;
  const gain = plan ? plan.worth - plan.invested : 0;
  const pct = plan && plan.invested > 0 ? (gain / plan.invested) * 100 : 0;
  const m = (v: number) => money(v, cur).replace("-", "−");

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      <form className="min-w-0 space-y-4 rounded-card bg-card p-5" onSubmit={(e) => e.preventDefault()}>
        <label className="block text-sm font-semibold">
          Coin
          <select value={coin} onChange={(e) => setCoin(e.target.value)} className={FIELD}>
            {SAVE_COINS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <label className="block text-sm font-semibold">
            Amount each time
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className={`${FIELD} tabular-nums`} />
          </label>
          <MoneySelect cur={cur} onChange={setCur} className="pb-0.5" />
        </div>
        <label className="block text-sm font-semibold">
          How often
          <select value={every} onChange={(e) => setEvery(e.target.value as Every)} className={FIELD}>
            {EVERY.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Starting
          <select value={years} onChange={(e) => setYears(Number(e.target.value))} className={FIELD}>
            {SINCE.map((x) => <option key={x.years} value={x.years}>{x.label}</option>)}
          </select>
        </label>
        <p className="text-sm text-muted">Daily prices in {cur} over the coin&apos;s whole life. <PoweredBy /></p>
      </form>

      <section aria-labelledby="plan-result" className="min-w-0 rounded-card bg-card p-5">
        {!plan ? (
          load.failed && load.final ? (
            <p className="font-semibold text-down">{load.message}</p>
          ) : !(value > 0) ? (
            <p className="text-muted">Enter an amount above zero.</p>
          ) : (
            <div className="space-y-3" aria-label="Loading prices">
              <div className="skeleton h-12 w-2/3 rounded-lg" />
              <div className="skeleton h-[200px] rounded-lg" />
              {load.failed >= 2 && <StillTrying retry={load.retry}>The price history is slow to arrive. Still trying.</StillTrying>}
            </div>
          )
        ) : (
          <>
            <h2 id="plan-result" className="text-sm text-muted">
              {every === "once" ? `${m(value)} of ${name} bought` : `${m(value)} of ${name} ${EVERY.find((x) => x.id === every)?.label.toLowerCase()}`} since{" "}
              {new Date(plan.start).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </h2>
            <p className="mt-1 font-display text-[40px] leading-tight font-bold tabular-nums">{m(plan.worth)}</p>
            <p className={`font-semibold tabular-nums ${gain > 0 ? "text-up" : gain < 0 ? "text-down" : "text-muted"}`}>
              {gain >= 0 ? "+" : "−"}{m(Math.abs(gain)).replace("−", "")} ({gain >= 0 ? "+" : "−"}{Math.abs(pct).toFixed(1)}%) on {m(plan.invested)} put in
            </p>
            <PlanChart path={plan.path} cur={cur} />
            <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                ["Buys", String(plan.buys)],
                ["Coins held", plan.units.toLocaleString("en-US", { maximumSignificantDigits: 6 })],
                ["Average price", m(plan.average)],
                ["All on day one", m(plan.lumpWorth)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-[14px] bg-raised p-3">
                  <dt className="text-sm text-muted">{k}</dt>
                  <dd className="mt-0.5 text-lg font-bold whitespace-nowrap tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-muted">
              &quot;All on day one&quot; is the same total put in on the first day instead. Past prices do not tell you future ones, and fees are left out.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
