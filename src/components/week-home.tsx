"use client";

import { ScrollText, TrendingDown, TrendingUp, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { Digest } from "@/lib/digest";
import { useStoredText } from "@/lib/store";
import { digestWords } from "@/lib/digest-words";
import { useLocalMoney } from "./local-money";
import { useLoad } from "./use-load";
import { useWallet } from "./wallet-provider";

/** This week, named by its Monday in the reader's time: "2026-12-14". A new digest is ready each Monday. */
export function weekKey(now = new Date()): string {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Whether this week's digest has been read, shared by the Home card, the notice and the digest page. */
export function useDigestSeen() {
  const [seen, setSeen] = useStoredText("zolvy:digest-seen");
  // Read in the browser only: the server prerenders without a clock, and it renders nothing that depends on this.
  const week = useSyncExternalStore(noop, () => weekKey(), () => "");
  const markSeen = useCallback(() => {
    if (week) setSeen(week);
  }, [setSeen, week]);
  return { fresh: week !== "" && seen !== week, markSeen, week };
}

const noop = () => () => {};

function Change({ d, fmt }: { d: Digest; fmt: (v: number) => string }) {
  if (d.valueUsd == null || !d.weekAgoUsd) return null;
  const change = d.valueUsd - d.weekAgoUsd;
  const pct = (change / d.weekAgoUsd) * 100;
  const tone = Math.abs(pct) < 0.5 ? "text-muted" : change > 0 ? "text-up" : "text-down";
  return (
    <p className={`flex items-center gap-1.5 font-semibold tabular-nums ${tone}`}>
      {change >= 0 ? <TrendingUp aria-hidden="true" className="size-4" /> : <TrendingDown aria-hidden="true" className="size-4" />}
      {change >= 0 ? "+" : "-"}
      {fmt(Math.abs(change)).replace("-", "")} ({pct >= 0 ? "+" : "-"}
      {Math.abs(pct).toFixed(1)}%) in 7 days
    </p>
  );
}

/** Home's short version of the weekly digest for the active wallet, with a "New" mark until this week's is read. */
export function WeekCard() {
  const { ready, active } = useWallet();
  const money = useLocalMoney();
  const { fresh, markSeen } = useDigestSeen();
  const load = useLoad<Digest>(active ? `/api/digest?address=${active.address}` : null, 600_000);
  if (!ready || !active) return null;
  const d = load.data && load.data.address === active.address ? load.data : null;
  const lines = d ? digestWords(d, money.fmt).slice(1, 3) : [];
  return (
    <section aria-labelledby="week-home-title" className="rounded-card bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="week-home-title" className="flex items-center gap-2 font-semibold">
          <ScrollText aria-hidden="true" className="size-[18px]" /> Your week
        </h2>
        {fresh && <span className="rounded-full bg-brand px-2.5 py-0.5 text-[12px] font-semibold text-white">New this week</span>}
      </div>
      {!d ? (
        <div className="mt-3 space-y-2" aria-label="Loading your week">
          <div className="skeleton h-5 w-1/2" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-4/5" />
        </div>
      ) : (
        <>
          <div className="mt-2">
            <Change d={d} fmt={money.fmt} />
          </div>
          <ul className="mt-2 space-y-1.5 text-sm">
            {(lines.length ? lines : digestWords(d, money.fmt).slice(0, 1)).map((l) => (
              <li key={l} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-text" />
                <span>{l}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href="/digest" onClick={markSeen} className="press mt-4 flex min-h-12 items-center justify-center rounded-full bg-raised font-semibold">
        Read your week
      </Link>
    </section>
  );
}

/**
 * Once a week, a card at the top right says the weekly digest is ready, with the week's change in one line. It stays
 * away once the digest is read or the card is dismissed, until next Monday.
 */
export function WeekNotice() {
  const { ready, active } = useWallet();
  const path = usePathname();
  const money = useLocalMoney();
  const { fresh, markSeen, week } = useDigestSeen();
  const [dismissed, setDismissed] = useStoredText("zolvy:digest-dismissed");
  const [shown, setShown] = useState(false);
  const wanted = ready && !!active && fresh && dismissed !== week && path !== "/digest";
  const load = useLoad<Digest>(wanted && active ? `/api/digest?address=${active.address}` : null);

  useEffect(() => {
    if (!wanted) return;
    // A moment after the page settles, so it never covers what the reader came for while it loads.
    const t = setTimeout(() => setShown(true), 2500);
    return () => clearTimeout(t);
  }, [wanted]);

  if (!wanted || !shown) return null;
  const d = load.data && active && load.data.address === active.address ? load.data : null;
  const change = d && d.valueUsd != null && d.weekAgoUsd ? d.valueUsd - d.weekAgoUsd : null;
  const line =
    change == null
      ? "What your wallet is worth, what moved it and what you traded, in plain words."
      : `${active?.name ?? "Your wallet"} is ${Math.abs(change) < 0.01 ? "about level" : `${change > 0 ? "up" : "down"} ${money.fmt(Math.abs(change))}`} on a week ago. See what moved it.`;
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-3 top-[calc(var(--top-bar)+12px)] z-30 sm:inset-x-auto sm:right-4 sm:w-[360px]">
      <div className="sheet-in flex items-start gap-3 rounded-card border border-line bg-card p-3 shadow-xl">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-white">
          <ScrollText className="size-4" />
        </span>
        <Link href="/digest" onClick={markSeen} className="min-w-0 flex-1 text-sm">
          <span className="block font-semibold">Your weekly digest is ready</span>
          <span className="block text-muted">{line}</span>
        </Link>
        <button type="button" aria-label="Dismiss until next week" onClick={() => setDismissed(week)} className="press grid size-9 shrink-0 place-items-center rounded-full bg-raised">
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}
