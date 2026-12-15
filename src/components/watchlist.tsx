"use client";

// avoid-ai-design-ignore: I3 (Star is the watchlist's icon in the menu too)
import { Star, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { exitLevel } from "@/lib/exit";
import { usd } from "@/lib/format";
import { getJson } from "@/lib/get-json";
import { useHydrated } from "@/lib/store";
import { useLoad } from "./use-load";

export type Watched = { address: string; symbol: string; name: string; image: string | null };

const KEY = "zolvy.watchlist.v1";
const listeners = new Set<() => void>();
let cache: { raw: string | null; list: Watched[] } = { raw: null, list: [] };
const EMPTY: Watched[] = [];

function read(): Watched[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    let list: Watched[] = [];
    try {
      list = raw ? (JSON.parse(raw) as Watched[]) : [];
    } catch {
      list = [];
    }
    cache = { raw, list };
  }
  return cache.list;
}

function write(list: Watched[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

export function useWatchlist() {
  const list = useSyncExternalStore(subscribe, read, () => EMPTY);
  const ready = useHydrated();
  const toggle = useCallback((token: Watched) => {
    const current = read();
    write(current.some((t) => t.address === token.address) ? current.filter((t) => t.address !== token.address) : [token, ...current].slice(0, 30));
  }, []);
  return { list, toggle, ready };
}

export function WatchButton({ token }: { token: Watched }) {
  const { list, toggle, ready } = useWatchlist();
  const on = list.some((t) => t.address === token.address);
  // Until the watchlist has been read, the button cannot know which way it points.
  if (!ready) return <span aria-hidden="true" className="skeleton block min-h-11 min-w-[112px] shrink-0 rounded-full" />;
  return (
    <button type="button" data-key="watch" aria-pressed={on} onClick={() => toggle(token)} className="press inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-raised px-4 font-semibold whitespace-nowrap">
      <Star aria-hidden="true" className="size-4" fill={on ? "currentColor" : "none"} />
      {on ? "Watching" : "Watch"}
    </button>
  );
}

type Prices = Record<string, { price: number | null; liquidity: number | null }>;

/** A list-shaped skeleton for the moment before the device's own list has been read. */
export function ListSkeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div aria-label={label} className="rounded-card bg-card px-4 py-1">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
          <span className="skeleton size-10 shrink-0 rounded-full" />
          <span className="min-w-0 flex-1">
            <span className="skeleton block h-4 w-24" />
            <span className="skeleton mt-1.5 block h-3 w-40 max-w-full" />
          </span>
          <span className="skeleton h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

export function WatchlistView() {
  const { list, toggle, ready } = useWatchlist();
  const addresses = list.map((t) => t.address).join(",");
  // Read again every 30 seconds. A failed read keeps the last prices on screen and tries again by itself.
  const { data, failed } = useLoad<{ prices: Prices }>(addresses ? `/api/prices?addresses=${addresses}` : null, 30_000);
  const prices = data?.prices ?? null;

  if (!ready) return <ListSkeleton label="Loading your watchlist" />;
  if (list.length === 0) {
    return (
      <div className="rounded-card bg-card p-5">
        <p className="font-semibold">Nothing on your watchlist yet</p>
        <p className="mt-1 text-muted">Open a token and tap Watch, or start with one of these. The list is saved on this device only.</p>
        <Starters onAdd={toggle} />
        <Link href="/markets" className="press mt-4 inline-flex min-h-12 items-center rounded-full bg-raised px-6 font-semibold">
          Browse markets
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-card bg-card px-4">
      {failed > 0 && (
        <p role="status" className="flex items-center gap-2 border-b border-line py-3 text-[13px] text-muted">
          <span aria-hidden="true" className="spinner" />
          {prices ? "The last price refresh did not come through, so these are from a moment ago. It refreshes by itself." : "Prices are slow to arrive. Still trying by itself."}
        </p>
      )}
      <ul>
        {list.map((t) => {
          const live = prices?.[t.address];
          const exit = exitLevel(live?.liquidity);
          return (
            <li key={t.address} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
              <Link href={`/t/${t.address}`} className="flex min-w-0 flex-1 items-center gap-3">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-raised font-semibold">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {t.image ? <img src={t.image} alt="" width={40} height={40} className="size-10 object-cover" /> : t.symbol.slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{t.symbol}</span>
                  <span className="block truncate text-[13px] text-muted">{exit ? exit.label : t.name}</span>
                </span>
                <span className="font-semibold">{prices ? usd(live?.price) : <span className="skeleton block h-4 w-16" />}</span>
              </Link>
              <button type="button" onClick={() => toggle(t)} aria-label={`Remove ${t.symbol} from watchlist`} className="press grid size-11 place-items-center rounded-full bg-raised">
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type Starter = { address: string; symbol: string; name: string; image: string | null };

/** Trending tokens offered while the watchlist is empty. */
function Starters({ onAdd }: { onAdd: (token: Watched) => void }) {
  const [rows, setRows] = useState<Starter[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getJson("/api/pulse?kind=trending")
      .then((json: { rows: Starter[] }) => {
        if (!cancelled) setRows(json.rows.slice(0, 6));
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!rows) return <div className="skeleton mt-3 h-12 w-full" aria-label="Loading suggestions" />;
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {rows.map((r) => (
        <li key={r.address}>
          <button type="button" onClick={() => onAdd({ address: r.address, symbol: r.symbol, name: r.name, image: r.image })} className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-raised px-4 font-semibold">
            <Star aria-hidden="true" className="size-4" />
            {r.symbol}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The watchlist as a row of chips with live prices, shown on top of market pages. Renders nothing while the list is empty. */
export function FavoritesStrip() {
  const { list } = useWatchlist();
  const [prices, setPrices] = useState<Prices | null>(null);
  const addresses = list.map((t) => t.address).join(",");
  useEffect(() => {
    if (!addresses) return;
    let cancelled = false;
    getJson(`/api/prices?addresses=${addresses}`)
      .then((json: { prices: Prices }) => {
        if (!cancelled) setPrices(json.prices);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [addresses]);
  if (list.length === 0) return null;
  return (
    <section aria-labelledby="fav-title" className="mb-3">
      <h2 id="fav-title" className="mb-1.5 text-sm font-medium text-muted">Your favorites</h2>
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {list.map((t) => (
          <li key={t.address} className="shrink-0">
            <Link href={`/t/${t.address}`} className="press flex min-h-11 items-center gap-2 rounded-full bg-card px-4 text-sm">
              <Star aria-hidden="true" className="size-3.5 shrink-0 text-caution" fill="currentColor" />
              <span className="font-semibold">{t.symbol}</span>
              <span className="text-muted">{prices ? usd(prices[t.address]?.price) : "..."}</span>
            </Link>
          </li>
        ))}
        <li className="shrink-0">
          <Link href="/watchlist" className="press flex min-h-11 items-center rounded-full bg-raised px-4 text-sm font-semibold">Open watchlist</Link>
        </li>
      </ul>
    </section>
  );
}
