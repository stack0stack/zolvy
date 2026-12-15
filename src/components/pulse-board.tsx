"use client";

import { readSettings } from "@/lib/settings";
// avoid-ai-design-ignore: I3 (Star is the watchlist's icon in the menu too)
import { ListFilter, Pause, Play, ShieldCheck, Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { exitLevel } from "@/lib/exit";
import { direction, percent, usd, usdCompact } from "@/lib/format";
import type { BoardFilter, BoardKind, PulseRow } from "@/lib/traders";
import type { Verdict } from "@/lib/checks";
import { QuickBuy } from "./quick-buy";
import { useWatchlist } from "./watchlist";
import { getJson } from "@/lib/get-json";
import { PoweredBy } from "@/components/powered-by";

const BOARDS: { id: BoardKind; label: string; note: string }[] = [
  { id: "new", label: "New pairs", note: "Pools created in the last minutes. Most of these go to zero. Check before you buy." },
  { id: "trending", label: "Trending", note: "The pools with the most activity right now." },
  { id: "alpha", label: "Alpha", note: "1 to 7 days old with at least $50k of pool money, most traded first." },
  { id: "gainers", label: "Gainers", note: "Biggest 24 hour rises among pools with at least $20k of pool money." },
  { id: "active", label: "Most active", note: "The most trades in the last 24 hours." },
];
const FIELDS: { key: keyof BoardFilter; label: string; hint: string }[] = [
  { key: "liqMin", label: "Pool money, at least ($)", hint: "50000" },
  { key: "ageMaxH", label: "Age, at most (hours)", hint: "24" },
  { key: "volMin", label: "Traded in 24h, at least ($)", hint: "100000" },
  { key: "capMin", label: "Market cap, from ($)", hint: "100000" },
  { key: "capMax", label: "Market cap, up to ($)", hint: "5000000" },
];
const PRESETS: { label: string; values: Draft }[] = [
  { label: "Pool over $50k", values: { liqMin: "50000" } },
  { label: "Under 24 hours old", values: { ageMaxH: "24" } },
  { label: "Traded over $100k", values: { volMin: "100000" } },
  { label: "Cap $100k to $5M", values: { capMin: "100000", capMax: "5000000" } },
];
const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const VERDICT_TONE: Record<Verdict["level"], string> = { clear: "text-up", slow: "text-caution", walk: "text-down" };
type CheckItem = { address: string; found: boolean; verdict?: Verdict };
const REFRESH_SECONDS = 15;
const MAX_PAGES = 10;

type Draft = Partial<Record<keyof BoardFilter, string>>;
/** A short two-note tone and a buzz on phones. Only plays once the reader has switched sound on in Settings. */
function chime() {
  try {
    const Audio = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    const ctx = new Audio();
    [880, 1320].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + i * 0.09 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.09 + 0.12);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.09);
      osc.stop(ctx.currentTime + i * 0.09 + 0.14);
    });
    setTimeout(() => void ctx.close(), 600);
    navigator.vibrate?.(60);
  } catch {
    // A browser that will not play sound is not a reason to stop the board.
  }
}

type Data = { key: string; rows: PulseRow[]; flash: Record<string, "up" | "down">; pages: number; done: boolean; at: number };

function age(iso: string | null, now: number): string {
  if (!iso) return "?";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function queryOf(kind: BoardKind, applied: Draft, page: number): string {
  const parts = [`kind=${kind}`, `page=${page}`];
  for (const [key, value] of Object.entries(applied)) if (value) parts.push(`${key}=${encodeURIComponent(value)}`);
  return parts.join("&");
}

/** Live boards of Solana pools. With a limit it is a compact preview; without, it has limits, a watch star, quick buy and More. */
export function PulseBoard({ initial = "new", limit }: { initial?: BoardKind; limit?: number }) {
  const compact = limit != null;
  const { list: watched, toggle } = useWatchlist();
  const [kind, setKind] = useState<BoardKind>(initial);
  const [draft, setDraft] = useState<Draft>({});
  const [applied, setApplied] = useState<Draft>({});
  const [showFilters, setShowFilters] = useState(false);
  const [paused, setPaused] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [now, setNow] = useState(0);
  /** The check column is off until asked for, because it looks up every token on the board. */
  const [checksOn, setChecksOn] = useState(false);
  const [verdicts, setVerdicts] = useState<Record<string, Verdict | null>>({});
  const key = queryOf(kind, applied, 1);
  const current = data && data.key === key ? data : null;
  const browsing = (current?.pages ?? 1) > 1;

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      getJson(`/api/board?${key}`)
        .then((json: { rows: PulseRow[] }) => {
          if (cancelled) return;
          setFailed(false);
          setData((prev) => {
            const flash: Record<string, "up" | "down"> = {};
            if (prev && prev.key === key) {
              const before = new Map(prev.rows.map((r) => [r.address, r.price]));
              if (readSettings().sound && json.rows.some((r: PulseRow) => !before.has(r.address))) chime();
              for (const r of json.rows) {
                const old = before.get(r.address);
                if (old != null && r.price != null && r.price !== old) flash[r.address] = r.price > old ? "up" : "down";
              }
            }
            return { key, rows: json.rows, flash, pages: 1, done: json.rows.length === 0, at: Date.now() };
          });
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
    load();
    if (paused || browsing) return () => void (cancelled = true);
    const timer = setInterval(load, REFRESH_SECONDS * 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [key, paused, browsing]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  const unchecked = checksOn && current ? current.rows.map((r) => r.address).filter((a) => !(a in verdicts)).slice(0, 12).join(",") : "";
  useEffect(() => {
    if (!unchecked) return;
    let cancelled = false;
    getJson(`/api/checks?addresses=${unchecked}`)
      .then((json: { items: CheckItem[] }) => {
        if (cancelled) return;
        setVerdicts((prev) => {
          const next = { ...prev };
          for (const address of unchecked.split(",")) next[address] = null;
          for (const item of json.items) next[item.address] = item.found && item.verdict ? item.verdict : null;
          return next;
        });
      })
      .catch(() => {
        if (!cancelled) setVerdicts((prev) => ({ ...prev, ...Object.fromEntries(unchecked.split(",").map((a) => [a, null])) }));
      });
    return () => {
      cancelled = true;
    };
  }, [unchecked]);

  async function more() {
    if (!current) return;
    setLoadingMore(true);
    try {
      const json = await getJson<{ rows?: PulseRow[] }>(`/api/board?${queryOf(kind, applied, current.pages + 1)}`);
      const fresh = json.rows ?? [];
      setData((prev) => {
        if (!prev || prev.key !== key) return prev;
        const have = new Set(prev.rows.map((r) => r.address));
        const added = fresh.filter((r) => !have.has(r.address));
        return { ...prev, rows: [...prev.rows, ...added], flash: {}, pages: prev.pages + 1, done: fresh.length === 0 || prev.pages + 1 >= MAX_PAGES };
      });
    } catch {
      setFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const board = BOARDS.find((b) => b.id === kind) ?? BOARDS[0];
  const rows = current ? (compact ? current.rows.slice(0, limit) : current.rows) : null;
  const activeCount = Object.values(applied).filter(Boolean).length;
  const status = failed
    ? "Update failed, retrying"
    : browsing
      ? "Showing more rows, auto-refresh is off"
      : paused
        ? "Paused"
        : current && now
          ? `Updated ${Math.max(0, Math.round((now - current.at) / 1000))}s ago`
          : "Loading";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Boards" className="flex min-w-0 basis-full gap-2 overflow-x-auto pb-1 lg:flex-1 lg:basis-auto">
          {BOARDS.map((b) => (
            <button key={b.id} role="tab" type="button" aria-selected={b.id === kind} onClick={() => setKind(b.id)} className={`press min-h-11 shrink-0 rounded-full px-4 font-semibold transition-colors ${b.id === kind ? "bg-text text-canvas" : "bg-card text-muted"}`}>
              {b.label}
            </button>
          ))}
        </div>
        {!compact && (
          <button type="button" aria-expanded={showFilters} aria-controls="board-filters" onClick={() => setShowFilters((v) => !v)} className={`press flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ${activeCount ? "bg-brand text-white" : "bg-card"}`}>
            <ListFilter aria-hidden="true" className="size-4" />
            Filters{activeCount ? ` (${activeCount})` : ""}
          </button>
        )}
        {!compact && (
          <button type="button" aria-pressed={checksOn} onClick={() => setChecksOn((v) => !v)} className={`press flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ${checksOn ? "bg-brand text-white" : "bg-card"}`}>
            <ShieldCheck aria-hidden="true" className="size-4" />
            Checks
          </button>
        )}
        <button type="button" aria-pressed={paused} onClick={() => setPaused((p) => !p)} className="press flex min-h-11 items-center gap-2 rounded-full bg-card px-4 text-sm font-semibold">
          {paused ? <Play aria-hidden="true" className="size-4" /> : <Pause aria-hidden="true" className="size-4" />}
          {paused ? "Resume" : "Pause"}
        </button>
      </div>

      {!compact && showFilters && (
        <form
          id="board-filters"
          className="pop-in mt-2 rounded-card bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            setApplied(draft);
          }}
        >
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.label} type="button" onClick={() => { const next = { ...draft, ...p.values }; setDraft(next); setApplied(next); }} className="press min-h-10 rounded-full bg-raised px-4 text-sm font-semibold">
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {FIELDS.map((f) => (
              <label key={f.key} className="text-[13px] font-medium">
                {f.label}
                <input
                  inputMode="numeric"
                  value={draft[f.key] ?? ""}
                  placeholder={f.hint}
                  onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value.replace(/[^0-9]/g, "").slice(0, 12) })}
                  className="mt-1 min-h-11 w-full rounded-[14px] border border-line bg-canvas px-3 text-base outline-none focus-visible:border-brand-text"
                />
              </label>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button type="submit" className="press min-h-11 rounded-full bg-brand px-5 font-semibold text-white">Apply filters</button>
            <button type="button" onClick={() => { setDraft({}); setApplied({}); }} className="press min-h-11 rounded-full bg-raised px-5 font-semibold">Clear all</button>
          </div>
        </form>
      )}

      <div className="mt-2 rounded-card bg-card">
        <p className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 text-sm text-muted">
          <span>{board.note}</span>
          <span aria-live="polite" className="flex items-center gap-2">
            {!paused && !browsing && !failed && <i aria-hidden="true" className="live-dot" />}
            {status}
          </span>
        </p>
        {!rows && !failed && <div className="skeleton m-4 h-80" aria-label="Loading board" />}
        {!rows && failed && (
          <>
            <div className="skeleton m-4 h-40" aria-label="Loading board" />
            <p role="status" className="flex items-center gap-2 px-4 pb-4 text-sm text-muted">
              {!paused && <span aria-hidden="true" className="spinner" />}
              {paused ? "The board did not load. Press Resume to try again." : `The board is slow to arrive. Still trying every ${REFRESH_SECONDS} seconds.`}
            </p>
          </>
        )}
        {rows && rows.length === 0 && <p className="p-4 text-muted">{activeCount ? "No pool passes these filters right now. Loosen one and try again." : "Nothing on this board right now."}</p>}
        {rows && rows.length > 0 && (
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[12px] text-muted">
                  <th scope="col" aria-label="Watch" className="w-10 py-2 pl-3 font-medium" />
                  <th scope="col" className="py-2 pr-2 font-medium">Token</th>
                  <th scope="col" className="py-2 pr-1.5 pl-1 text-right font-medium sm:px-2">
                    Price
                    {/* On a phone the 1 hour move sits under the price, so the row fits the screen. */}
                    <span className="block font-normal sm:hidden">1h</span>
                  </th>
                  {!compact && <th scope="col" className="hidden px-2 py-2 text-right font-medium lg:table-cell">Market cap</th>}
                  <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">5m</th>
                  <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">1h</th>
                  {!compact && <th scope="col" className="hidden px-2 py-2 text-right font-medium xl:table-cell">6h</th>}
                  <th scope="col" className="hidden px-2 py-2 text-right font-medium md:table-cell">24h</th>
                  <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">Pool money</th>
                  {!compact && <th scope="col" className="hidden px-2 py-2 text-right font-medium xl:table-cell">Traded 24h</th>}
                  <th scope="col" className="hidden px-2 py-2 text-right font-medium md:table-cell">Buys / sells</th>
                  {checksOn && <th scope="col" className="px-2 py-2 text-right font-medium">Check</th>}
                  <th scope="col" aria-label="Buy" className="sticky right-0 bg-card py-2 pr-1.5 pl-0.5 text-right font-medium sm:pr-3 sm:pl-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const exit = exitLevel(r.liquidity);
                  const starred = watched.some((w) => w.address === r.address);
                  const trades = r.buys24 + r.sells24;
                  const flash = current?.flash[r.address];
                  return (
                    <tr key={r.address} className="anim-in border-t border-line" style={{ "--i": i % 20 } as React.CSSProperties}>
                      <td className="py-1 pl-0.5 sm:pl-3">
                        <button type="button" aria-pressed={starred} aria-label={starred ? `Stop watching ${r.symbol}` : `Watch ${r.symbol}`} onClick={() => toggle({ address: r.address, symbol: r.symbol, name: r.name, image: r.image })} className="press grid size-11 place-items-center rounded-full">
                          <Star aria-hidden="true" className={`size-[18px] ${starred ? "fill-caution text-caution" : "text-muted"}`} />
                        </button>
                      </td>
                      <td className="py-1.5 pr-2">
                        <Link href={`/t/${r.address}`} className="flex min-h-11 items-center gap-2.5">
                          {/* Under 400px wide the logo makes way for the price and the Buy button. */}
                          <span className="hidden min-[400px]:contents">
                            <Logo image={r.image} letter={r.symbol.slice(0, 1)} />
                          </span>
                          <span className="min-w-0">
                            <span className="block max-w-[76px] truncate font-semibold max-[359px]:max-w-[60px] min-[400px]:max-w-[92px] sm:max-w-[150px]">{r.symbol}</span>
                            <span className="block max-w-[76px] truncate text-[12px] text-muted max-[359px]:max-w-[60px] min-[400px]:max-w-[92px] sm:max-w-[150px]">
                              {now ? age(r.createdAt, now) : "..."} old{exit ? `, ${exit.label.toLowerCase()}` : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td key={`${r.price}`} className={`rounded-md py-2 pr-1.5 pl-1 text-right font-semibold whitespace-nowrap max-[359px]:text-[13px] sm:px-2 ${flash ? `flash-${flash}` : ""}`}>
                        {usd(r.price)}
                        <span className={`block text-[12px] font-normal sm:hidden ${TONE[direction(r.h1)]}`}>{percent(r.h1)}</span>
                      </td>
                      {!compact && <td className="hidden px-2 py-2 text-right whitespace-nowrap lg:table-cell">{usdCompact(r.marketCap)}</td>}
                      <td className={`hidden px-2 py-2 text-right whitespace-nowrap sm:table-cell ${TONE[direction(r.m5)]}`}>{percent(r.m5)}</td>
                      <td className={`hidden px-2 py-2 text-right whitespace-nowrap sm:table-cell ${TONE[direction(r.h1)]}`}>{percent(r.h1)}</td>
                      {!compact && <td className={`hidden px-2 py-2 text-right whitespace-nowrap xl:table-cell ${TONE[direction(r.h6)]}`}>{percent(r.h6)}</td>}
                      <td className={`hidden px-2 py-2 text-right whitespace-nowrap md:table-cell ${TONE[direction(r.h24)]}`}>{percent(r.h24)}</td>
                      <td className="hidden px-2 py-2 text-right whitespace-nowrap sm:table-cell">{usdCompact(r.liquidity)}</td>
                      {!compact && <td className="hidden px-2 py-2 text-right whitespace-nowrap xl:table-cell">{usdCompact(r.volume24h)}</td>}
                      <td className="hidden px-2 py-2 text-right whitespace-nowrap md:table-cell">
                        <span className="text-up">{r.buys24}</span> / <span className="text-down">{r.sells24}</span>
                        {trades > 0 && (
                          <span aria-hidden="true" className="mt-1 ml-auto flex h-1 w-16 overflow-hidden rounded-full bg-down">
                            <i className="h-full bg-up" style={{ width: `${(r.buys24 / trades) * 100}%` }} />
                          </span>
                        )}
                      </td>
                      {checksOn && (
                        <td className="px-2 py-2 text-right text-[13px] font-semibold whitespace-nowrap">
                          {!(r.address in verdicts) ? <span className="skeleton inline-block h-4 w-14" aria-label="Checking" /> : verdicts[r.address] ? <span className={VERDICT_TONE[verdicts[r.address]!.level]}>{verdicts[r.address]!.label}<span className="ml-1.5 text-[12px] font-normal text-muted">risk {verdicts[r.address]!.score}</span></span> : <span className="text-muted">No data</span>}
                        </td>
                      )}
                      {/* The Buy button stays pinned at the right edge, so a very long price can never push it out of sight. */}
                      <td className="sticky right-0 bg-card py-1 pr-1.5 pl-0.5 text-right sm:pr-3 sm:pl-2">
                        <QuickBuy address={r.address} symbol={r.symbol} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!compact && current && !current.done && rows && rows.length > 0 && (
          <button type="button" disabled={loadingMore} onClick={more} className="flex min-h-12 w-full items-center justify-center gap-2 border-t border-line font-semibold text-brand-text disabled:opacity-60">
            {loadingMore && <span aria-hidden="true" className="spinner" />}
            {loadingMore ? "Loading more" : "More"}
          </button>
        )}
        {!compact && current?.done && rows && rows.length > 0 && <p className="border-t border-line p-3 text-center text-sm text-muted">That is everything on this board.</p>}
      </div>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Refreshes every {REFRESH_SECONDS} seconds while you are on the first page.</p>
    </div>
  );
}

/** A round token logo that falls back to the first letter when there is no picture or it fails to load. */
function Logo({ image, letter }: { image: string | null; letter: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-[13px] font-semibold">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && !failed ? <img src={image} alt="" width={32} height={32} loading="lazy" onError={() => setFailed(true)} className="size-8 object-cover" /> : letter}
    </span>
  );
}
