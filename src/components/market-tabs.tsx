"use client";

import Link from "next/link";
import { useState } from "react";
import type { MarketRow } from "@/lib/coingecko";
import { exitLevel } from "@/lib/exit";
import { direction, percent, usd } from "@/lib/format";

export type MarketTab = { id: string; label: string; note: string; rows: MarketRow[] };

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;

export function MarketTabs({ tabs }: { tabs: MarketTab[] }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id);
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!active) return null;

  return (
    <div>
      <div role="tablist" aria-label="Market lists" className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const selected = tab.id === active.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls="market-panel"
              onClick={() => setActiveId(tab.id)}
              className={`press min-h-11 shrink-0 rounded-full px-4 font-semibold ${selected ? "bg-text text-canvas" : "bg-card text-muted"}`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div id="market-panel" role="tabpanel" aria-labelledby={`tab-${active.id}`} className="mt-3 rounded-card bg-card px-4">
        <p className="border-b border-line py-3 text-sm text-muted">{active.note}</p>
        {active.rows.length === 0 && <p className="py-6 text-muted">Nothing to show here right now. Check back in a minute.</p>}
        <ul>
          {active.rows.map((row) => (
            <Row key={row.key} row={row} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function Row({ row }: { row: MarketRow }) {
  const dir = direction(row.change24h);
  const exit = exitLevel(row.liquidityUsd);
  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={row.href} className="flex items-center gap-3 py-3">
      <Logo row={row} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{row.symbol}</p>
        {exit ? (
          <p className="flex items-center gap-1.5 text-[13px] text-muted">
            <span aria-hidden="true" className="inline-flex gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <i key={n} className={`h-3 w-1 rounded-sm bg-current ${n <= exit.notches ? "" : "opacity-25"}`} />
              ))}
            </span>
            {exit.label}
          </p>
        ) : (
          <p className="truncate text-[13px] text-muted">{row.name}</p>
        )}
      </div>
      {row.spark && <Spark points={row.spark} tone={TONE[dir]} />}
      <div className="text-right">
        <p className="font-semibold">{usd(row.price)}</p>
        <p className={`text-[13px] ${TONE[dir]}`}>{percent(row.change24h)}</p>
      </div>
      </Link>
    </li>
  );
}

function Logo({ row }: { row: MarketRow }) {
  const [failed, setFailed] = useState(false);
  if (!row.image || failed) {
    return (
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-raised font-semibold">
        {row.symbol.slice(0, 1)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={row.image} alt="" width={40} height={40} loading="lazy" onError={() => setFailed(true)} className="size-10 shrink-0 rounded-full bg-raised object-cover" />
  );
}

function Spark({ points, tone }: { points: number[]; tone: string }) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const path = points.map((p, i) => `${((i / (points.length - 1)) * 64).toFixed(1)},${(22 - ((p - min) / span) * 20).toFixed(1)}`).join(" ");
  return (
    <svg aria-hidden="true" viewBox="0 0 64 24" className={`hidden h-6 w-16 shrink-0 min-[380px]:block ${tone}`}>
      <polyline points={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
