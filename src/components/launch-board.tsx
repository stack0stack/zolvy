"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { Crown, Globe, GraduationCap, ListFilter, Moon, Pause, PieChart, Play, Rocket, Sprout, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { direction, percent, usd, usdCompact } from "@/lib/format";
import { PADS, type LaunchRow, type Launchpad, type Pad } from "@/lib/launchpads";
import { QuickBuy } from "./quick-buy";
import { getJson } from "@/lib/get-json";

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const SORTS = [
  { id: "curve", label: "Closest to graduating" },
  { id: "hot", label: "Busiest this hour" },
  { id: "volume", label: "Most traded today" },
  { id: "cap", label: "Biggest market cap" },
  { id: "new", label: "Newest" },
] as const;
type Sort = (typeof SORTS)[number]["id"];
const COLUMNS = [
  { id: "curve", title: "On the curve", short: "On curve", note: "Under 60% of the way.", empty: "No token is early on the curve right now." },
  { id: "almost", title: "About to graduate", short: "Almost", note: "60% or more of the way.", empty: "No token is close to graduating right now." },
  { id: "graduated", title: "Just graduated", short: "Graduated", note: "Curve complete, now in an open pool.", empty: "No token graduated in the last hours." },
] as const;
type ColumnId = (typeof COLUMNS)[number]["id"];
const ICON: Record<ColumnId, React.ReactNode> = {
  curve: <Sprout aria-hidden="true" className="size-5 text-muted" />,
  almost: <Rocket aria-hidden="true" className="size-5 text-caution" />,
  graduated: <GraduationCap aria-hidden="true" className="size-5 text-up" />,
};
const REFRESH_MS = 15_000;
const LIMITS = [
  { id: "social", label: "Has a website or socials", icon: Globe },
  { id: "holders", label: "100 holders or more", icon: Users },
  { id: "top10", label: "Top 10 hold under 30%", icon: PieChart },
] as const;

function order(rows: LaunchRow[], sort: Sort): LaunchRow[] {
  const by: Record<Sort, (r: LaunchRow) => number> = {
    curve: (r) => r.graduation ?? 0,
    hot: (r) => r.buysH1 + r.sellsH1,
    volume: (r) => r.volume24h ?? 0,
    cap: (r) => r.marketCap ?? 0,
    new: (r) => (r.createdAt ? Date.parse(r.createdAt) : 0),
  };
  return [...rows].sort((a, b) => by[sort](b) - by[sort](a));
}

function age(iso: string | null, now: number): string {
  if (!iso || !now) return "";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s old`;
  if (s < 3600) return `${Math.floor(s / 60)}m old`;
  if (s < 86400) return `${Math.floor(s / 3600)}h old`;
  return `${Math.floor(s / 86400)}d old`;
}

/** Rows that changed place slide to the new one, so the eye can follow a token up or down its column. */
function useSlide(root: React.RefObject<HTMLElement | null>, stamp: string) {
  const seen = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, number>();
    el.querySelectorAll<HTMLElement>("[data-slide]").forEach((node) => {
      const id = node.dataset.slide ?? "";
      const top = node.offsetTop;
      next.set(id, top);
      const before = seen.current.get(id);
      if (!still && before != null && before !== top) node.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,.8,.2,1)" });
    });
    seen.current = next;
  }, [root, stamp]);
}

type Change = { fresh: Set<string>; moved: Record<string, "up" | "down"> };
type State = { data: Launchpad; change: Change; failed: boolean; pad: Pad };

/** What is new and which prices moved between two answers. */
function diff(before: Launchpad, after: Launchpad): Change {
  const old = new Map([...before.curve, ...before.almost, ...before.graduated].map((r) => [r.address, r.price]));
  const fresh = new Set<string>();
  const moved: Change["moved"] = {};
  for (const r of [...after.curve, ...after.almost, ...after.graduated]) {
    if (!old.has(r.address)) fresh.add(r.address);
    else {
      const was = old.get(r.address);
      if (was != null && r.price != null && was !== r.price) moved[r.address] = r.price > was ? "up" : "down";
    }
  }
  return { fresh, moved };
}

/** Pump.fun tokens in three live columns, with a name filter, a sort choice and the token closest to graduating. */
export function LaunchBoard({ initial }: { initial: Launchpad }) {
  const [state, setState] = useState<State>({ data: initial, change: { fresh: new Set(), moved: {} }, failed: false, pad: "pump" });
  const [sort, setSort] = useState<Sort>("curve");
  const [text, setText] = useState("");
  const [paused, setPaused] = useState(false);
  const [tab, setTab] = useState<ColumnId>("almost");
  const [now, setNow] = useState(0);
  const [limits, setLimits] = useState({ social: false, holders: false, top10: false });
  const [pad, setPad] = useState<Pad>("pump");
  const [loading, setLoading] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  /** The limits the data on screen was fetched with. The first data comes with the page and has none. */
  const loaded = useRef("");
  const { data, change } = state;
  const query = [pad !== "pump" && `pad=${pad}`, limits.social && "social=1", limits.holders && "holders=100", limits.top10 && "top10=30"].filter(Boolean).join("&");

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = (replace: boolean) => {
      if (document.hidden && !replace) return;
      getJson(`/api/launch${query ? `?${query}` : ""}`)
        .then((next: Launchpad) => {
          if (cancelled) return;
          loaded.current = query;
          setLoading(false);
          // After a change of limits the whole list is different, so nothing is marked as new or moved.
          setState((prev) => (replace ? { data: next, change: { fresh: new Set(), moved: {} }, failed: false, pad } : next.at === prev.data.at ? { ...prev, failed: false } : { ...prev, data: next, change: diff(prev.data, next), failed: false }));
        })
        .catch(() => {
          if (cancelled) return;
          setLoading(false);
          setState((prev) => ({ ...prev, failed: true }));
        });
    };
    if (loaded.current !== query) load(true);
    if (paused) return () => {
      cancelled = true;
    };
    const timer = setInterval(() => load(false), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [paused, query, pad]);

  const needle = text.trim().toLowerCase();
  const pass = (rows: LaunchRow[]) => order(needle ? rows.filter((r) => r.symbol.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle)) : rows, sort);
  const lists: Record<ColumnId, LaunchRow[]> = { curve: pass(data.curve), almost: pass(data.almost), graduated: pass(data.graduated) };
  const king = [...data.almost, ...data.curve].sort((a, b) => (b.graduation ?? 0) - (a.graduation ?? 0))[0];
  const everything = [...data.curve, ...data.almost, ...data.graduated];
  const padName = PADS[state.pad].label;
  const seconds = now ? Math.max(0, Math.round((now - Date.parse(data.at)) / 1000)) : null;
  useSlide(board, `${data.at}:${sort}:${needle}`);

  return (
    <div className="flex flex-col gap-4">
      <dl className="hidden grid-cols-2 gap-3 sm:grid lg:grid-cols-4">
        <Tile label="On the curve" value={String(data.curve.length)} note="under 60% of the way" />
        <Tile label="About to graduate" value={String(data.almost.length)} note="60% or more" tone="text-caution" />
        <Tile label="Graduated in 24 hours" value={String(data.graduated.length)} note="now in an open pool" tone="text-up" />
        <Tile label="Traded in 24 hours" value={usdCompact(everything.reduce((sum, r) => sum + (r.volume24h ?? 0), 0))} note={`across ${everything.length} tokens shown`} />
      </dl>

      {king && (
        <section id="king" aria-labelledby="king-title" className="flex items-start gap-3 rounded-card bg-card p-4">
          <Crown aria-hidden="true" className="mt-1 size-6 shrink-0 text-caution" />
          <div className="min-w-0 flex-1">
            <h2 id="king-title" className="text-sm font-medium text-muted">King of the hill on {padName}: closest to graduating right now</h2>
            <Link href={`/t/${king.address}`} className="block truncate font-display text-lg font-bold tracking-tight">
              {king.symbol} <span className="font-sans text-sm font-normal text-muted">{king.name}</span>
            </Link>
            <span aria-hidden="true" className="mt-1.5 block h-1.5 max-w-md overflow-hidden rounded-full bg-raised">
              <i className="block h-full rounded-full bg-caution transition-[width] duration-500" style={{ width: `${Math.min(100, king.graduation ?? 0)}%` }} />
            </span>
            <p className="mt-1.5 text-sm">
              <span className="font-semibold">{(king.graduation ?? 0).toFixed(0)}%</span> of the curve, cap <span className="font-semibold">{usdCompact(king.marketCap)}</span>,{" "}
              <span className="whitespace-nowrap">
                <span className="text-up">{king.buysH1} buys</span> / <span className="text-down">{king.sellsH1} sells</span> this hour
              </span>
            </p>
          </div>
          <QuickBuy address={king.address} symbol={king.symbol} />
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Filter tokens by name"
          placeholder="Filter by name"
          className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-card px-4 text-base outline-none focus-visible:border-brand-text lg:w-52 lg:flex-none"
        />
        <button type="button" aria-pressed={paused} onClick={() => setPaused((v) => !v)} className="press flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-card px-4 text-sm font-semibold lg:order-last">
          {paused ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
          {paused ? "Resume" : "Pause"}
        </button>
        <div role="group" aria-label="Sort by" className="flex min-w-0 basis-full gap-2 overflow-x-auto lg:flex-1 lg:basis-auto">
          {SORTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={sort === s.id} onClick={() => setSort(s.id)} className={`press min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${sort === s.id ? "bg-text text-canvas" : "bg-card text-muted"}`}>
              {s.label}
            </button>
          ))}
        </div>
        <p role="status" className="flex basis-full items-center gap-2 text-sm text-muted lg:basis-auto">
          {!paused && <span className="live-dot" aria-hidden="true" />}
          {loading ? "Applying" : paused ? "Paused" : state.failed ? "Could not refresh. Trying again." : seconds == null ? "Live" : `Updated ${seconds}s ago`}
        </p>
      </div>

      <div role="group" aria-label="Launchpad" className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <Rocket aria-hidden="true" className="size-4" />
          Launchpad
        </span>
        {(Object.keys(PADS) as Pad[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={pad === id}
            onClick={() => {
              if (pad === id) return;
              setPad(id);
              setLoading(true);
            }}
            className={`press min-h-10 rounded-full px-3.5 text-sm font-semibold transition-colors ${pad === id ? "bg-text text-canvas" : "bg-card text-muted"}`}
          >
            {PADS[id].label}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Only show tokens that" className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <ListFilter aria-hidden="true" className="size-4" />
          Only show
        </span>
        {LIMITS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={limits[l.id]}
            onClick={() => {
              setLimits((v) => ({ ...v, [l.id]: !v[l.id] }));
              setLoading(true);
            }}
            className={`press flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors ${limits[l.id] ? "bg-brand text-white" : "bg-card text-muted"}`}
          >
            <l.icon aria-hidden="true" className="size-4" />
            {l.label}
          </button>
        ))}
        {loading && <span className="spinner" aria-hidden="true" />}
        {query && !loading && everything.length === 0 && <span className="text-sm text-muted">No token passes all of these right now.</span>}
      </div>

      <div role="tablist" aria-label="Column to show" className="grid grid-cols-3 gap-1 rounded-full bg-card p-1 xl:hidden">
        {COLUMNS.map((c) => (
          <button key={c.id} type="button" role="tab" aria-selected={tab === c.id} onClick={() => setTab(c.id)} className={`press min-h-11 rounded-full px-2 text-sm font-semibold transition-colors ${tab === c.id ? "bg-text text-canvas" : "text-muted"}`}>
            <span className="sm:hidden">{c.short}</span>
            <span className="hidden sm:inline">{c.title}</span> <span className="font-normal opacity-70">{lists[c.id].length}</span>
          </button>
        ))}
      </div>

      <div ref={board} aria-busy={loading} className={`grid grid-cols-1 gap-4 transition-opacity xl:grid-cols-3 xl:items-start ${loading ? "opacity-50" : ""}`}>
        {COLUMNS.map((c) => (
          <section key={c.id} id={c.id} aria-labelledby={`${c.id}-title`} className={`min-w-0 rounded-card bg-card ${tab === c.id ? "" : "hidden xl:block"}`}>
            <div className="px-4 pt-4 pb-2">
              {/* avoid-ai-design-ignore: SD5 (the count of tokens in the column) */}
              <h2 id={`${c.id}-title`} className="flex items-center gap-2 font-semibold">
                {ICON[c.id]}
                {c.title}
                <span className="ml-auto rounded-full bg-raised px-2 py-0.5 text-[13px] font-semibold">{lists[c.id].length}</span>
              </h2>
              <p className="text-sm text-muted">{c.note}</p>
            </div>
            {lists[c.id].length === 0 && <p className="px-4 pb-4 text-muted">{needle ? "No token here matches that name." : c.empty}</p>}
            <ul className="relative overflow-y-auto overscroll-contain px-4 xl:max-h-[calc(100dvh-150px)]">
              {lists[c.id].map((r, i) => (
                <Card key={r.address} row={r} column={c.id} index={i} now={now} fresh={change.fresh.has(r.address)} moved={change.moved[r.address]} stamp={data.at} />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {data.quiet.length > 0 && (
        <section id="quiet" aria-labelledby="quiet-title" className="rounded-card bg-card px-4 py-4">
          {/* avoid-ai-design-ignore: SD5 (the count of quiet tokens) */}
          <h2 id="quiet-title" className="flex items-center gap-2 font-semibold">
            <Moon aria-hidden="true" className="size-5 text-muted" />
            Graduated, then went quiet
            <span className="ml-auto rounded-full bg-raised px-2 py-0.5 text-[13px] font-semibold">{data.quiet.length}</span>
          </h2>
          <p className="text-sm text-muted">Finished the curve in the last 3 days and now trade under $500 a day. This is where most launches end up.</p>
          <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {data.quiet.map((r, i) => (
              <li key={r.address} className="anim-in" style={{ "--i": i } as React.CSSProperties}>
                <Link href={`/t/${r.address}`} className="flex min-h-12 items-center gap-2.5 rounded-xl bg-raised px-3 py-2">
                  <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-card text-[13px] font-semibold opacity-70">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.image ? <img src={r.image} alt="" width={32} height={32} loading="lazy" className="size-8 object-cover grayscale" /> : r.symbol.slice(0, 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.symbol}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {age(r.createdAt, now) || "age unknown"}, traded {usdCompact(r.volume24h)}
                    </span>
                  </span>
                  <span className={`shrink-0 text-[12px] whitespace-nowrap ${TONE[direction(r.h24)]}`}>{percent(r.h24)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Tile({ label, value, note, tone = "" }: { label: string; value: string; note: string; tone?: string }) {
  return (
    <div className="rounded-card bg-card p-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`font-display text-xl font-bold tracking-tight ${tone}`}>{value}</dd>
      <dd className="hidden text-[12px] text-muted sm:block">{note}</dd>
    </div>
  );
}

function Card({ row: r, column, index, now, fresh, moved, stamp }: { row: LaunchRow; column: ColumnId; index: number; now: number; fresh: boolean; moved?: "up" | "down"; stamp: string }) {
  const pct = Math.min(100, Math.max(0, r.graduation ?? 0));
  const trades = r.buysH1 + r.sellsH1;
  const old = age(r.createdAt, now);
  return (
    <li data-slide={`${column}:${r.address}`} className="anim-in border-b border-line py-3 last:border-b-0" style={{ "--i": index } as React.CSSProperties}>
      <div className="flex items-center gap-3">
        <Link href={`/t/${r.address}`} className="flex min-w-0 flex-1 items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-sm font-semibold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.image ? <img src={r.image} alt="" width={40} height={40} loading="lazy" className="size-10 object-cover" /> : r.symbol.slice(0, 1)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate font-semibold">{r.symbol}</span>
              {fresh && <span className="pop-in shrink-0 rounded-md bg-brand px-1.5 py-0.5 text-[11px] font-semibold text-white">New here</span>}
            </span>
            <span className="block truncate text-[12px] text-muted">
              {old ? `${old}, ` : ""}cap {usdCompact(r.marketCap)}, vol {usdCompact(r.volume24h)}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span key={moved ? `${stamp}:${moved}` : "still"} className={`block rounded px-1 font-semibold ${moved ? `flash-${moved}` : ""}`}>{usd(r.price)}</span>
            <span className={`block px-1 text-[12px] whitespace-nowrap ${TONE[direction(r.h1)]}`}>{percent(r.h1)} 1h</span>
          </span>
        </Link>
        <QuickBuy address={r.address} symbol={r.symbol} />
      </div>
      <div className="mt-2 flex items-center gap-2 text-[12px]">
        <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
          <i className={`block h-full rounded-full transition-[width] duration-500 ${r.completed ? "bg-up" : pct >= 60 ? "bg-caution" : "bg-brand"}`} style={{ width: `${pct}%` }} />
        </span>
        <span className="w-[104px] text-right text-muted">{r.completed ? "Graduated" : `${pct.toFixed(0)}% of the curve`}</span>
      </div>
      <p className="mt-1 flex items-center gap-2 text-[12px] text-muted">
        {trades > 0 ? (
          <>
            <span aria-hidden="true" className="flex h-1 w-14 overflow-hidden rounded-full bg-down/60">
              <i className="block h-full bg-up" style={{ width: `${(r.buysH1 / trades) * 100}%` }} />
            </span>
            <span>
              <span className="text-up">{r.buysH1} buys</span> / <span className="text-down">{r.sellsH1} sells</span> this hour, {r.buyersH1} buyers
            </span>
          </>
        ) : (
          "No trades in the last hour"
        )}
      </p>
    </li>
  );
}
