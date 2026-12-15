"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { getJson } from "@/lib/get-json";
import { useState } from "react";
import { direction, percent, usd, usdCompact } from "@/lib/format";
import type { CoinRow } from "@/lib/markets";

export type CoinTab = {
  id: string; label: string; note: string; rows: CoinRow[];
  /** Set when the list continues on the server: the More button then loads the next 100. */
  more?: { category: string | null; order: "market_cap_desc" | "volume_desc" };
};
type Extra = { rows: CoinRow[]; page: number; done: boolean };
type Mood = "all" | "up" | "down";
type SortKey = "rank" | "price" | "h1" | "h24" | "d7" | "marketCap" | "volume";
type Sort = { key: SortKey; dir: 1 | -1 };

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const COLUMNS: { key: SortKey; label: string; show: string }[] = [
  { key: "price", label: "Price", show: "" },
  { key: "h1", label: "1h", show: "hidden md:table-cell" },
  { key: "h24", label: "24h", show: "" },
  { key: "d7", label: "7d", show: "hidden md:table-cell" },
  { key: "marketCap", label: "Market cap", show: "hidden lg:table-cell" },
  { key: "volume", label: "Volume 24h", show: "hidden lg:table-cell" },
];

/** A sortable, filterable price table with a tab per list. */
export function CoinTable({ tabs, limit, moreHref }: { tabs: CoinTab[]; limit?: number; moreHref?: string }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id);
  const [sort, setSort] = useState<Sort | null>(null);
  const [filter, setFilter] = useState("");
  const [mood, setMood] = useState<Mood>("all");
  const [extra, setExtra] = useState<Record<string, Extra>>({});
  const [loading, setLoading] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!active) return null;

  const loaded = extra[active.id];
  const all = loaded ? [...active.rows, ...loaded.rows] : active.rows;
  const needle = filter.trim().toLowerCase();
  let rows = needle ? all.filter((r) => r.symbol.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle)) : all;
  if (mood !== "all") rows = rows.filter((r) => r.h24 != null && (mood === "up" ? r.h24 > 0 : r.h24 < 0));

  async function more() {
    if (!active.more) return;
    const page = (loaded?.page ?? 1) + 1;
    setLoading(true);
    setMoreFailed(false);
    try {
      const { category, order } = active.more;
      // Tried three times before it counts as failed.
      const json = await getJson<{ rows?: CoinRow[] }>(`/api/coins?order=${order}&page=${page}${category ? `&category=${category}` : ""}`);
      if (!json.rows) throw new Error("no rows");
      const fresh = json.rows;
      setExtra((prev) => {
        const have = new Set([...active.rows, ...(prev[active.id]?.rows ?? [])].map((r) => r.id));
        return { ...prev, [active.id]: { rows: [...(prev[active.id]?.rows ?? []), ...fresh.filter((r) => !have.has(r.id))], page, done: fresh.length < 100 } };
      });
    } catch {
      setMoreFailed(true);
    } finally {
      setLoading(false);
    }
  }
  if (sort) {
    rows = [...rows].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av == null) return 1;
      if (bv == null) return -1;
      return (av - bv) * sort.dir;
    });
  }
  if (limit) rows = rows.slice(0, limit);

  const toggle = (key: SortKey) => setSort((prev) => (prev?.key === key ? (prev.dir === -1 ? { key, dir: 1 } : null) : { key, dir: -1 }));
  // The direction is drawn as an icon; aria-sort on the header already tells a screen reader.
  const mark = (key: SortKey) =>
    sort?.key === key ? sort.dir === -1 ? <ArrowDown aria-hidden="true" className="ml-0.5 inline size-3 align-[-1px]" /> : <ArrowUp aria-hidden="true" className="ml-0.5 inline size-3 align-[-1px]" /> : null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Lists" className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={tab.id === active.id}
              onClick={() => {
                setActiveId(tab.id);
                setSort(null);
                setMood("all");
              }}
              className={`press min-h-11 shrink-0 rounded-full px-4 font-semibold ${tab.id === active.id ? "bg-text text-canvas" : "bg-card text-muted"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {!limit && (
          <div role="group" aria-label="Show coins that are" className="flex gap-1 rounded-full bg-card p-1">
            {(["all", "up", "down"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)} className={`press min-h-9 rounded-full px-3 text-sm font-semibold transition-colors ${mood === m ? "bg-raised" : "text-muted"}`}>
                {m === "all" ? "All" : m === "up" ? "Up today" : "Down today"}
              </button>
            ))}
          </div>
        )}
        {!limit && (
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter this list by name"
            placeholder="Filter this list"
            className="min-h-11 w-full rounded-full border border-line bg-card px-4 text-base outline-none focus-visible:border-brand-text sm:w-48"
          />
        )}
      </div>

      <div className="mt-2 rounded-card bg-card">
        <p className="border-b border-line px-4 py-3 text-sm text-muted">{active.note}</p>
        {rows.length === 0 ? (
          <p className="p-4 text-muted">{needle || mood !== "all" ? "Nothing in this list matches. Clear the filter to see every coin." : "Nothing to show here right now. Check back in a minute."}</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[320px] text-sm">
              <thead>
                <tr className="text-[12px] text-muted">
                  <th scope="col" aria-sort={sort?.key === "rank" ? (sort.dir === 1 ? "ascending" : "descending") : undefined} className="hidden w-12 py-0.5 pl-4 text-left font-medium sm:table-cell">
                    <button type="button" onClick={() => toggle("rank")} className="-ml-2 inline-flex min-h-11 min-w-11 items-center px-2">#{mark("rank")}</button>
                  </th>
                  <th scope="col" className="py-2 pr-2 pl-4 text-left font-medium sm:pl-2">Coin</th>
                  {COLUMNS.map((c) => (
                    <th key={c.key} scope="col" aria-sort={sort?.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : undefined} className={`px-2 py-0.5 text-right font-medium ${c.show}`}>
                      {/* A 44px target, pulled out to the right so the label still lines up with the numbers under it. */}
                      <button type="button" onClick={() => toggle(c.key)} className="-mr-2 inline-flex min-h-11 min-w-11 items-center justify-end px-2 whitespace-nowrap">
                        {c.label}
                        {mark(c.key)}
                      </button>
                    </th>
                  ))}
                  <th scope="col" className="hidden py-2 pr-4 pl-2 text-right font-medium xl:table-cell">Last 7 days</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id} className="anim-in border-t border-line" style={{ "--i": i % 20 } as React.CSSProperties}>
                    <td className="hidden py-2 pl-4 text-muted sm:table-cell">{r.rank ?? ""}</td>
                    <td className="py-1.5 pr-2 pl-4 sm:pl-2">
                      <Link href={r.href} className="flex min-h-11 items-center gap-2.5">
                        <Logo row={r} />
                        <span className="min-w-0">
                          <span className="block max-w-[110px] truncate font-semibold sm:max-w-[160px]">{r.symbol}</span>
                          <span className="block max-w-[110px] truncate text-[12px] text-muted sm:max-w-[160px]">{r.name}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-2 py-2 text-right font-semibold whitespace-nowrap">{usd(r.price)}</td>
                    <td className={`hidden px-2 py-2 text-right whitespace-nowrap md:table-cell ${TONE[direction(r.h1)]}`}>{percent(r.h1)}</td>
                    <td className={`px-2 py-2 text-right whitespace-nowrap ${TONE[direction(r.h24)]}`}>{percent(r.h24)}</td>
                    <td className={`hidden px-2 py-2 text-right whitespace-nowrap md:table-cell ${TONE[direction(r.d7)]}`}>{percent(r.d7)}</td>
                    <td className="hidden px-2 py-2 text-right lg:table-cell">{usdCompact(r.marketCap)}</td>
                    <td className="hidden px-2 py-2 text-right lg:table-cell">{usdCompact(r.volume)}</td>
                    <td className="hidden py-2 pr-4 pl-2 xl:table-cell">{r.spark && <Spark points={r.spark} tone={TONE[direction(r.d7)]} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!limit && active.more && !loaded?.done && !needle && (
          <button type="button" disabled={loading} onClick={more} className="flex min-h-12 w-full items-center justify-center gap-2 border-t border-line font-semibold text-brand-text disabled:opacity-60">
            {loading && <span aria-hidden="true" className="spinner" />}
            {loading ? "Loading more" : moreFailed ? "More did not load. Tap to try again" : `More (showing ${all.length})`}
          </button>
        )}
        {!limit && active.more && loaded?.done && <p className="border-t border-line p-3 text-center text-sm text-muted">That is the whole list: {all.length} coins.</p>}
        {moreHref && (
          <Link href={moreHref} className="flex min-h-12 items-center justify-center border-t border-line font-semibold text-brand-text">
            See the full list
          </Link>
        )}
      </div>
    </div>
  );
}

function Logo({ row }: { row: CoinRow }) {
  const [failed, setFailed] = useState(false);
  if (!row.image || failed) {
    return (
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-[13px] font-semibold">
        {row.symbol.slice(0, 1)}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={row.image} alt="" width={32} height={32} loading="lazy" onError={() => setFailed(true)} className="size-8 shrink-0 rounded-full bg-raised object-cover" />;
}

function Spark({ points, tone }: { points: number[]; tone: string }) {
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const path = points.map((p, i) => `${((i / (points.length - 1)) * 96).toFixed(1)},${(26 - ((p - min) / span) * 24).toFixed(1)}`).join(" ");
  return (
    <svg aria-hidden="true" viewBox="0 0 96 28" className={`ml-auto h-7 w-24 ${tone}`}>
      <polyline points={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
