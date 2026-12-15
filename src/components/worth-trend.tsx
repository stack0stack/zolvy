"use client";

import { ChartLine } from "lucide-react";
import { useEffect, useState } from "react";
import { usd } from "@/lib/format";
import { useStoredList } from "@/lib/store";
import { Sparkline } from "./charts";
import { getJson } from "@/lib/get-json";

type Point = { day: string; total: number };
const KEY = "zolvy.worth.v1";

/**
 * What all the reader's wallets were worth on each day they opened Zolvy, drawn as a line.
 * There is no server account to keep this, so the record is made here, on this device, from today on.
 */
export function WorthTrend({ addresses }: { addresses: string[] }) {
  const { list, update } = useStoredList<Point>(KEY, 180);
  const key = addresses.join(",");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    Promise.all(
      key.split(",").map((address) =>
        getJson(`/api/portfolio?address=${address}`)
          .then((json: { total: number }) => json.total),
      ),
    )
      .then((totals) => {
        if (cancelled) return;
        const day = new Date().toISOString().slice(0, 10);
        const total = totals.reduce((sum, v) => sum + v, 0);
        update((current) => [...current.filter((p) => p.day !== day), { day, total }].sort((a, b) => a.day.localeCompare(b.day)));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [key, update]);

  if (!key) return null;
  const first = list[0];
  const last = list[list.length - 1];
  const moved = first && last && first.total > 0 ? ((last.total - first.total) / first.total) * 100 : null;
  return (
    <section id="worth" aria-labelledby="worth-title" className="mb-4 rounded-card bg-card p-5">
      <h2 id="worth-title" className="flex items-center gap-2 font-semibold">
        <ChartLine aria-hidden="true" className="size-[18px] text-muted" />
        Your wallets over time
      </h2>
      {list.length === 0 && !failed && <div className="skeleton mt-3 h-16 w-full" aria-label="Recording today's value" />}
      {list.length === 0 && failed && <p className="mt-1 text-sm text-muted">Today&apos;s value did not load, so nothing was recorded. It tries again next time you open this page.</p>}
      {list.length === 1 && (
        <p className="mt-1 text-sm text-muted">
          Recording started today at <span className="font-semibold text-text">{usd(list[0].total)}</span>. Zolvy has no account to store history, so the line is drawn from the days you open the app on this device.
        </p>
      )}
      {list.length > 1 && last && first && (
        <>
          <div className="mt-3">
            <Sparkline points={list.map((p) => p.total)} width={600} height={84} fluid label={`Value of your wallets on ${list.length} days, from ${first.day} to ${last.day}`} />
          </div>
          <p className="mt-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="text-muted">
              {first.day}: <span className="font-semibold text-text">{usd(first.total)}</span>
            </span>
            {moved != null && <span className={moved > 0 ? "font-semibold text-up" : moved < 0 ? "font-semibold text-down" : "text-muted"}>{moved >= 0 ? "+" : "-"}{Math.abs(moved).toFixed(1)}% over {list.length} recorded days</span>}
            <span className="text-muted">
              {last.day}: <span className="font-semibold text-text">{usd(last.total)}</span>
            </span>
          </p>
          <p className="mt-1 text-[12px] text-muted">One point per day you opened Zolvy on this device. Money you added or sent moves the line too.</p>
        </>
      )}
    </section>
  );
}
