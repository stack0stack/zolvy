"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { shortAddress, usd } from "@/lib/format";
import type { Trade } from "@/lib/onchain";
import { useSettings, writeSettings } from "@/lib/settings";
import { WalletAvatar } from "./wallet-avatar";
import { getJson } from "@/lib/get-json";

const EVERY_MS = 10_000;

/** A price that refreshes itself every 10 seconds and glows green or red when it moves. */
export function LivePrice({ address, initial, className = "" }: { address: string; initial: number | null; className?: string }) {
  const [state, setState] = useState<{ price: number | null; flash: "up" | "down" | null }>({ price: initial, flash: null });
  useEffect(() => {
    let cancelled = false;
    const timer = setInterval(() => {
      getJson(`/api/prices?addresses=${address}`)
        .then((json: { prices: Record<string, { price: number | null }> }) => {
          const next = json.prices[address]?.price;
          if (cancelled || next == null) return;
          setState((prev) => ({ price: next, flash: prev.price != null && next !== prev.price ? (next > prev.price ? "up" : "down") : null }));
        })
        .catch(() => undefined);
    }, EVERY_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [address]);
  return (
    <p key={String(state.price)} aria-live="off" className={`rounded-lg ${state.flash ? `flash-${state.flash}` : ""} ${className}`}>
      {usd(state.price)}
    </p>
  );
}

/** The latest trades of a pool as a narrow tape. New trades slide in every 10 seconds. */
const TAPE_FIRST = 12;

/** The latest trades of a pool, refreshed every 10 seconds. Each row carries a faint bar sized by the trade, so the big ones stand out. */
export function LiveTape({ pool, token, initial }: { pool: string; token: string; initial: Trade[] }) {
  const [trades, setTrades] = useState(initial);
  const [stale, setStale] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const timer = setInterval(() => {
      getJson(`/api/trades?pool=${pool}&token=${token}`)
        .then((json: { trades: Trade[] }) => {
          if (cancelled) return;
          setTrades(json.trades);
          setStale(false);
        })
        .catch(() => {
          if (!cancelled) setStale(true);
        });
    }, EVERY_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pool, token]);
  if (trades.length === 0) return <p className="py-4 text-sm text-muted">No trades on record for this pool in the last day.</p>;
  const shown = all ? trades : trades.slice(0, TAPE_FIRST);
  const peak = Math.max(1, ...shown.map((t) => t.usd ?? 0));
  return (
    <>
      <div className="mt-3 flex items-center justify-between gap-2 text-[12px] text-muted">
        <span className="flex items-center gap-2">
          {!stale && <i aria-hidden="true" className="live-dot" />}
          {stale ? "Update failed, retrying" : "Live, every 10 seconds"}
        </span>
        <span>Time in UTC</span>
      </div>
      <ul className="mt-1.5 text-[13px]">
        {shown.map((t) => (
          <li key={t.id} className="anim-in relative border-b border-line last:border-b-0">
            <i aria-hidden="true" className={`absolute inset-y-1 right-8 rounded-sm ${t.side === "buy" ? "bg-up/10" : "bg-down/10"}`} style={{ width: `calc((100% - 2rem) * ${Math.max(0.04, (t.usd ?? 0) / peak)})` }} />
            <span className="relative flex min-h-9 items-center gap-2">
              <time dateTime={t.at} className="w-[60px] shrink-0 text-muted tabular-nums">{t.at.slice(11, 19)}</time>
              <span className={`w-9 shrink-0 font-semibold ${t.side === "buy" ? "text-up" : "text-down"}`}>{t.side === "buy" ? "Buy" : "Sell"}</span>
              <span className="min-w-0 flex-1 truncate text-right font-semibold tabular-nums">{usd(t.usd)}</span>
              <Link href={`/w/${t.wallet}`} aria-label={`Open trader ${shortAddress(t.wallet)}`} className="grid size-6 shrink-0 place-items-center">
                <WalletAvatar address={t.wallet} size={22} />
              </Link>
            </span>
          </li>
        ))}
      </ul>
      {trades.length > TAPE_FIRST && (
        <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)} className="mt-1 flex min-h-11 w-full items-center justify-center font-semibold text-brand-text">
          {all ? "Show fewer" : `Show all ${trades.length}`}
        </button>
      )}
    </>
  );
}

/** Shows or hides the order flow column on wide screens. The choice is kept in Settings. */
export function TapeToggle() {
  const { tape } = useSettings();
  return (
    <button type="button" aria-pressed={tape} onClick={() => writeSettings({ tape: !tape })} className="press hidden min-h-11 shrink-0 rounded-full bg-raised px-4 font-semibold lg:block">
      {tape ? "Hide order flow" : "Show order flow"}
    </button>
  );
}

/** Keeps the page in step with Settings: forced theme, the order flow column, row density and colours. Renders nothing. The view is kept by the server, in a cookie. */
export function SettingsSync() {
  const { theme, tape, dense, safeColors } = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
    root.dataset.tape = tape ? "on" : "off";
    root.dataset.dense = dense ? "on" : "off";
    root.dataset.colors = safeColors ? "safe" : "usual";
  }, [theme, tape, dense, safeColors]);
  return null;
}
