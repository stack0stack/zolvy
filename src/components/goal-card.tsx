"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set; a check mark is the reached state)
import { Check, Target } from "lucide-react";
import { useState } from "react";
import { isCurrency, money, type CurrencyCode } from "@/lib/pay";
import { useStoredText } from "@/lib/store";
import { useLocalMoney } from "./local-money";
import { useLoad } from "./use-load";
import { useWallet } from "./wallet-provider";

type Goal = { name: string; target: number; cur: CurrencyCode };
type Rates = { rates: Partial<Record<CurrencyCode, number>> };

const FIELD = "mt-1 min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 text-base outline-none focus-visible:border-brand-text";

function readGoal(raw: string | null): Goal | null {
  if (!raw) return null;
  try {
    const g = JSON.parse(raw) as Goal;
    return g && typeof g.name === "string" && g.target > 0 && isCurrency(g.cur) ? g : null;
  } catch {
    return null;
  }
}

/** A savings goal in the reader's own money, measured against what the active wallet is worth today. Kept on this device. */
export function GoalCard() {
  const { ready, active } = useWallet();
  const mine = useLocalMoney();
  const [raw, save] = useStoredText("zolvy:goal");
  const goal = readGoal(raw);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const worth = useLoad<{ total: number }>(active ? `/api/portfolio?address=${active.address}` : null, 60_000);
  const rates = useLoad<Rates>(goal && goal.cur !== "USD" ? "/api/pay/rates" : null, 120_000);
  if (!ready || !active) return null;

  const per = !goal || goal.cur === "USD" ? 1 : rates.data?.rates[goal.cur] && rates.data.rates.USD ? rates.data.rates[goal.cur]! / rates.data.rates.USD! : null;
  const have = worth.data && per != null ? worth.data.total * per : null;
  const pct = goal && have != null ? Math.min(100, (have / goal.target) * 100) : null;
  const done = pct != null && pct >= 100;

  if (!goal || editing) {
    const target = Number(amount.replace(",", "."));
    return (
      <section aria-labelledby="goal-title" className="rounded-card bg-card p-5">
        <h2 id="goal-title" className="flex items-center gap-2 font-semibold">
          <Target aria-hidden="true" className="size-[18px]" /> Save toward something
        </h2>
        <p className="mt-1 text-sm text-muted">Set a goal in {mine.cur} and see how close your wallet is, every time you open Zolvy.</p>
        <form
          className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || !(target > 0)) return;
            save(JSON.stringify({ name: name.trim().slice(0, 40), target, cur: mine.cur } satisfies Goal));
            setEditing(false);
          }}
        >
          <label className="block text-sm font-semibold">
            What for
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="A new phone" className={FIELD} />
          </label>
          <label className="block text-sm font-semibold">
            How much, in {mine.cur}
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="500" className={`${FIELD} tabular-nums`} />
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={!name.trim() || !(target > 0)} className="press min-h-12 flex-1 rounded-full bg-brand px-5 font-semibold text-white disabled:opacity-50">
              Set the goal
            </button>
            {goal && (
              <button type="button" onClick={() => setEditing(false)} className="press min-h-12 rounded-full bg-raised px-5 font-semibold">
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>
    );
  }

  return (
    <section aria-labelledby="goal-title" className="rounded-card bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="goal-title" className="flex min-w-0 items-center gap-2 font-semibold">
          <Target aria-hidden="true" className="size-[18px] shrink-0" /> <span className="truncate">Goal: {goal.name}</span>
        </h2>
        {done && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-up/15 px-2.5 py-0.5 text-[12px] font-semibold text-up">
            <Check aria-hidden="true" className="size-3.5" strokeWidth={2.6} /> Reached
          </span>
        )}
      </div>
      {pct == null ? (
        <div className="mt-3 space-y-2" aria-label="Loading your progress">
          <div className="skeleton h-3 w-full rounded-full" />
          <div className="skeleton h-4 w-2/3" />
        </div>
      ) : (
        <>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={`${Math.round(pct)}% of the goal`}>
            <div className={`grow-x h-full rounded-full ${done ? "bg-up" : "bg-brand"}`} style={{ width: `${Math.max(pct, 2)}%` }} />
          </div>
          <p className="mt-2 text-sm tabular-nums">
            <span className="font-semibold">{money(have!, goal.cur)}</span> of {money(goal.target, goal.cur)}, {pct.toFixed(pct < 10 ? 1 : 0)}% there
          </p>
          {!done && <p className="text-sm text-muted tabular-nums">{money(goal.target - have!, goal.cur)} to go. Counts everything in {active.name} at today&apos;s prices.</p>}
        </>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => { setName(goal.name); setAmount(String(goal.target)); setEditing(true); }} className="press min-h-10 rounded-full bg-raised px-4 text-sm font-semibold">
          Change
        </button>
        <button type="button" onClick={() => save("")} className="press min-h-10 rounded-full bg-raised px-4 text-sm font-semibold">
          Remove
        </button>
      </div>
    </section>
  );
}
