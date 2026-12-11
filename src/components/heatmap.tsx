"use client";

import Link from "next/link";
import { useState } from "react";
import { percent } from "@/lib/format";
import type { CoinRow } from "@/lib/markets";

export type HeatTab = { id: string; label: string; rows: CoinRow[] };
type Rect = { x: number; y: number; w: number; h: number };
const W = 100;
const H = 62;

/** Squarified treemap: lays out areas so the tiles stay as close to squares as possible. */
function squarify(values: number[]): Rect[] {
  const total = values.reduce((s, v) => s + v, 0);
  if (total <= 0) return [];
  const areas = values.map((v) => (v / total) * W * H);
  const out: Rect[] = [];
  let x = 0;
  let y = 0;
  let w = W;
  let h = H;
  let row: number[] = [];
  const sum = (list: number[]) => list.reduce((s, v) => s + v, 0);
  const worst = (list: number[], side: number) => {
    const s = sum(list);
    return Math.max((side * side * Math.max(...list)) / (s * s), (s * s) / (side * side * Math.min(...list)));
  };
  const place = (list: number[]) => {
    const s = sum(list);
    if (w >= h) {
      const rw = s / h;
      let cy = y;
      for (const a of list) {
        out.push({ x, y: cy, w: rw, h: a / rw });
        cy += a / rw;
      }
      x += rw;
      w -= rw;
    } else {
      const rh = s / w;
      let cx = x;
      for (const a of list) {
        out.push({ x: cx, y, w: a / rh, h: rh });
        cx += a / rh;
      }
      y += rh;
      h -= rh;
    }
  };
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(w, h);
    if (row.length === 0 || worst([...row, areas[i]], side) <= worst(row, side)) {
      row.push(areas[i]);
      i += 1;
    } else {
      place(row);
      row = [];
    }
  }
  if (row.length) place(row);
  return out;
}

function tint(change: number | null): string {
  if (change == null) return "var(--raised)";
  const strength = 0.18 + 0.62 * Math.min(1, Math.abs(change) / 10);
  return change >= 0 ? `rgb(20 150 95 / ${strength})` : `rgb(205 60 75 / ${strength})`;
}

/** The market as tiles: a tile's size is the coin's market cap, its colour is the 24 hour change. */
export function Heatmap({ tabs }: { tabs: HeatTab[] }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id);
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!active) return null;
  const rows = active.rows.filter((r) => (r.marketCap ?? 0) > 0).slice(0, 40);
  const rects = squarify(rows.map((r) => r.marketCap ?? 0));

  return (
    <div>
      <div role="tablist" aria-label="Markets" className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button key={tab.id} role="tab" type="button" aria-selected={tab.id === active.id} onClick={() => setActiveId(tab.id)} className={`press min-h-11 shrink-0 rounded-full px-4 font-semibold transition-colors ${tab.id === active.id ? "bg-text text-canvas" : "bg-card text-muted"}`}>
            {tab.label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="mt-2 rounded-card bg-card p-5 text-muted">Nothing to draw right now. Check back in a minute.</p>
      ) : (
        <div className="relative mt-2 w-full overflow-hidden rounded-card bg-card" style={{ aspectRatio: `${W} / ${H}` }}>
          {rows.map((r, i) => {
            const rect = rects[i];
            if (!rect) return null;
            const roomy = rect.w > 7 && rect.h > 6;
            return (
              <Link
                key={r.id}
                href={r.href}
                title={`${r.name}: ${percent(r.h24)}`}
                aria-label={`${r.name}, ${percent(r.h24)} in 24 hours`}
                className="anim-in absolute flex flex-col items-center justify-center overflow-hidden border border-canvas text-center text-text"
                style={{ left: `${rect.x}%`, top: `${(rect.y / H) * 100}%`, width: `${rect.w}%`, height: `${(rect.h / H) * 100}%`, background: tint(r.h24), "--i": i % 12 } as React.CSSProperties}
              >
                {(roomy || (rect.w > 4 && rect.h > 3.5)) && <span className={`font-semibold ${roomy ? "text-sm sm:text-base" : "text-[10px] sm:text-[12px]"}`}>{r.symbol}</span>}
                {roomy && <span className="text-[11px] sm:text-[13px]">{percent(r.h24)}</span>}
              </Link>
            );
          })}
        </div>
      )}
      <p className="mt-3 text-sm text-muted">
        The 40 biggest in each market. A bigger tile is a bigger market cap. Green rose in the last 24 hours, red fell, and a stronger colour is a bigger move. Hover or tap a tile for its name.
      </p>
    </div>
  );
}
