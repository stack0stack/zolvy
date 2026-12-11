"use client";

import { Bell, BellRing, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Verdict } from "@/lib/checks";
import { usd, usdCompact } from "@/lib/format";
import { useStoredList } from "@/lib/store";
import { ListSkeleton, useWatchlist } from "./watchlist";
import { getJson } from "@/lib/get-json";

export type AlertKind = "above" | "below" | "pool";
export type Alert = { id: string; address: string; symbol: string; kind: AlertKind; value: number; madeAt: string; firedAt?: string; firedValue?: number };
const KEY = "zolvy.alerts.v1";
const LEVELS = "zolvy.verdicts.v1";
export const ALERT_LIMIT = 30;

const WORDS: Record<AlertKind, string> = { above: "Price rises to", below: "Price falls to", pool: "Pool money falls below" };
const show = (a: Pick<Alert, "kind" | "value">) => (a.kind === "pool" ? usdCompact(a.value) : usd(a.value));

export function useAlerts() {
  const { list, update, ready } = useStoredList<Alert>(KEY, ALERT_LIMIT);
  return {
    alerts: list,
    ready,
    add: (a: Omit<Alert, "id" | "madeAt">) => update((current) => [{ ...a, id: `${a.address}:${a.kind}:${a.value}`, madeAt: new Date().toISOString() }, ...current.filter((x) => x.id !== `${a.address}:${a.kind}:${a.value}`)]),
    remove: (id: string) => update((current) => current.filter((x) => x.id !== id)),
    update,
  };
}

/** Shows a system notification when the reader has allowed them. The message inside the app is shown either way. */
function notify(title: string, body: string) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      new Notification(title, { body, icon: "/icon-192.png" });
    } catch {
      // Chrome on Android only shows notifications through the service worker.
      void navigator.serviceWorker?.ready.then((reg) => reg.showNotification(title, { body, icon: "/icon-192.png" })).catch(() => undefined);
    }
  } catch {
    // A browser that refuses is not a reason to break the page.
  }
}

/** The button on a token page: set a price or pool level and get told when it is reached. */
export function AlertButton({ address, symbol, price, liquidity }: { address: string; symbol: string; price: number | null; liquidity: number | null }) {
  const { alerts, add, remove } = useAlerts();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<AlertKind>("above");
  const [text, setText] = useState("");
  const mine = alerts.filter((a) => a.address === address);
  const live = mine.filter((a) => !a.firedAt).length;
  const base = kind === "pool" ? liquidity : price;
  const steps = kind === "above" ? [1.1, 1.25, 2] : kind === "below" ? [0.9, 0.75, 0.5] : [0.75, 0.5, 0.25];
  const value = Number(text);
  const wrongSide = base != null && value > 0 && (kind === "above" ? value <= base : value >= base);
  const full = alerts.length >= ALERT_LIMIT;

  return (
    <div className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="press flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-raised px-4 font-semibold">
        {live > 0 ? <BellRing aria-hidden="true" className="size-4 text-brand-text" /> : <Bell aria-hidden="true" className="size-4" />}
        Alert{live > 0 ? ` ${live}` : ""}
      </button>
      {open && (
        // On a phone the panel is pinned across the screen under the top bar, so it can never open past an edge. From a tablet up it drops from the button.
        <div role="dialog" aria-label={`Alerts for ${symbol}`} className="pop-in fixed inset-x-3 top-[68px] z-30 max-h-[calc(100dvh-150px)] overflow-y-auto rounded-card border border-line bg-card p-4 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:max-h-none sm:w-[340px] sm:overflow-visible">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold">Tell me when {symbol}</p>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="press grid size-9 place-items-center rounded-full bg-raised">
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
          <div role="group" aria-label="Kind of alert" className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-raised p-1 text-[13px]">
            {(["above", "below", "pool"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => {
                  setKind(k);
                  setText("");
                }}
                className={`press min-h-10 rounded-lg px-1 font-semibold ${kind === k ? "bg-card" : "text-muted"}`}
              >
                {k === "above" ? "Rises to" : k === "below" ? "Falls to" : "Pool drops"}
              </button>
            ))}
          </div>
          <label htmlFor="alert-value" className="mt-3 block text-sm text-muted">
            {WORDS[kind]} (now {base == null ? "no data" : kind === "pool" ? usdCompact(base) : usd(base)})
          </label>
          <div className="mt-1 flex items-center rounded-[14px] border border-line bg-canvas px-3 focus-within:border-brand-text">
            <span aria-hidden="true" className="text-muted">$</span>
            <input id="alert-value" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value.replace(/[^0-9.]/g, "").slice(0, 20))} placeholder="0.00" className="min-h-11 w-full bg-transparent px-2 text-base outline-none" />
          </div>
          {base != null && (
            <div className="mt-2 flex gap-1.5">
              {steps.map((s) => (
                <button key={s} type="button" onClick={() => setText(String(Number((base * s).toPrecision(4))))} className="press min-h-9 flex-1 rounded-full bg-raised text-[13px] font-semibold">
                  {s === 2 ? "2x" : `${s > 1 ? "+" : "−"}${Math.round(Math.abs(s - 1) * 100)}%`}
                </button>
              ))}
            </div>
          )}
          {wrongSide && <p className="mt-2 text-sm text-caution">{kind === "above" ? "That is not above the price now, so it would fire at once." : "That is not below the level now, so it would fire at once."}</p>}
          <button
            type="button"
            disabled={!(value > 0) || full}
            onClick={() => {
              add({ address, symbol, kind, value });
              setText("");
            }}
            className="press mt-3 min-h-11 w-full rounded-full bg-brand font-semibold text-white disabled:opacity-50"
          >
            Set alert
          </button>
          {full && <p className="mt-2 text-sm text-muted">You have {ALERT_LIMIT} alerts, which is the most. Remove one first.</p>}
          {mine.length > 0 && (
            <ul className="mt-3 border-t border-line pt-2">
              {mine.map((a) => (
                <li key={a.id} className="flex min-h-10 items-center justify-between gap-2 text-sm">
                  <span className={a.firedAt ? "text-muted line-through" : ""}>
                    {WORDS[a.kind]} {show(a)}
                  </span>
                  <button type="button" aria-label="Remove this alert" onClick={() => remove(a.id)} className="press grid size-8 place-items-center rounded-full bg-raised">
                    <Trash2 aria-hidden="true" className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[12px] text-muted">Checked every 30 seconds while Zolvy is open in a tab. It cannot reach you when the app is closed.</p>
        </div>
      )}
    </div>
  );
}

type Notice = { id: string; title: string; body: string; href: string };

/**
 * Runs while the app is open. Every 30 seconds it compares the reader's alerts with live prices,
 * and every 10 minutes it runs the checks again on the watchlist and says so when a result changed.
 */
export function AlertsWatcher() {
  const { alerts, update } = useAlerts();
  const { list: watched } = useWatchlist();
  const [notices, setNotices] = useState<Notice[]>([]);
  const live = alerts.filter((a) => !a.firedAt);
  const addresses = [...new Set(live.map((a) => a.address))].slice(0, 30).join(",");
  const watchKey = watched.map((w) => w.address).slice(0, 12).join(",");

  useEffect(() => {
    if (!addresses) return;
    let cancelled = false;
    const check = () =>
      getJson(`/api/prices?addresses=${addresses}`)
        .then((json: { prices: Record<string, { price: number | null; liquidity: number | null }> }) => {
          if (cancelled) return;
          const fired: Notice[] = [];
          update((current) =>
            current.map((a) => {
              if (a.firedAt) return a;
              const now = json.prices[a.address];
              const value = a.kind === "pool" ? now?.liquidity : now?.price;
              if (value == null) return a;
              const hit = a.kind === "above" ? value >= a.value : value <= a.value;
              if (!hit) return a;
              const title = `${a.symbol}: ${a.kind === "above" ? "price reached" : a.kind === "below" ? "price fell to" : "pool money fell to"} ${a.kind === "pool" ? usdCompact(value) : usd(value)}`;
              fired.push({ id: a.id, title, body: `Your alert was ${WORDS[a.kind].toLowerCase()} ${show(a)}.`, href: `/t/${a.address}` });
              return { ...a, firedAt: new Date().toISOString(), firedValue: value };
            }),
          );
          if (fired.length > 0) {
            fired.forEach((n) => notify(n.title, n.body));
            setNotices((old) => [...fired, ...old].slice(0, 4));
          }
        })
        .catch(() => undefined);
    check();
    const timer = setInterval(check, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [addresses, update]);

  useEffect(() => {
    if (!watchKey) return;
    let cancelled = false;
    const check = () =>
      getJson(`/api/checks?addresses=${watchKey}`)
        .then((json: { items: { address: string; found: boolean; symbol?: string; verdict?: Verdict }[] }) => {
          if (cancelled) return;
          let before: Record<string, Verdict["level"]> = {};
          try {
            before = JSON.parse(localStorage.getItem(LEVELS) ?? "{}") as Record<string, Verdict["level"]>;
          } catch {
            before = {};
          }
          const changed: Notice[] = [];
          const next: Record<string, Verdict["level"]> = {};
          for (const item of json.items) {
            if (!item.found || !item.verdict) continue;
            next[item.address] = item.verdict.level;
            const was = before[item.address];
            if (was && was !== item.verdict.level) {
              changed.push({
                id: `check:${item.address}:${item.verdict.level}`, href: `/t/${item.address}`,
                title: `${item.symbol ?? "A token you watch"}: check result is now ${item.verdict.label}`,
                body: `It was ${was === "clear" ? "Clear" : was === "slow" ? "Slow down" : "Walk away"}. Risk score ${item.verdict.score} of 100.`,
              });
            }
          }
          localStorage.setItem(LEVELS, JSON.stringify(next));
          if (changed.length > 0) {
            changed.forEach((n) => notify(n.title, n.body));
            setNotices((old) => [...changed, ...old].slice(0, 4));
          }
        })
        .catch(() => undefined);
    const first = setTimeout(check, 4000);
    const timer = setInterval(check, 600_000);
    return () => {
      cancelled = true;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [watchKey]);

  if (notices.length === 0) return null;
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-3 top-[72px] z-40 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-[360px]">
      {notices.map((n) => (
        <div key={n.id} className="sheet-in flex items-start gap-3 rounded-card border border-line bg-card p-3 shadow-xl">
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-white">
            <BellRing className="size-4" />
          </span>
          <Link href={n.href} onClick={() => setNotices((old) => old.filter((x) => x.id !== n.id))} className="min-w-0 flex-1 text-sm">
            <span className="block font-semibold">{n.title}</span>
            <span className="block text-muted">{n.body}</span>
          </Link>
          <button type="button" aria-label="Dismiss" onClick={() => setNotices((old) => old.filter((x) => x.id !== n.id))} className="press grid size-9 shrink-0 place-items-center rounded-full bg-raised">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Every alert the reader has set, on the Alerts page. */
export function AlertsList() {
  const { alerts, remove, update, ready } = useAlerts();
  const live = alerts.filter((a) => !a.firedAt);
  const fired = alerts.filter((a) => a.firedAt);
  if (!ready) return <ListSkeleton label="Loading your alerts" />;
  if (alerts.length === 0) {
    return (
      <div className="rounded-card bg-card p-5">
        <p className="font-semibold">No alert yet</p>
        <p className="mt-1 text-muted">Open any token and tap Alert, next to Watch. Pick a price to rise to, a price to fall to, or a pool level, and Zolvy tells you when it is reached.</p>
        <Link href="/pulse" className="press mt-4 inline-flex min-h-12 items-center rounded-full bg-brand px-6 font-semibold text-white">
          Find a token
        </Link>
      </div>
    );
  }
  const row = (a: Alert) => (
    <li key={a.id} className="anim-in flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
      <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-full ${a.firedAt ? "bg-raised text-muted" : "bg-brand text-white"}`}>
        {a.firedAt ? <Bell className="size-4" /> : <BellRing className="size-4" />}
      </span>
      <Link href={`/t/${a.address}`} className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {a.symbol} <span className="font-normal text-muted">{WORDS[a.kind].toLowerCase()}</span> {show(a)}
        </span>
        <span className="block truncate text-[13px] text-muted">
          {a.firedAt ? `Reached ${a.firedAt.slice(0, 16).replace("T", " ")} UTC${a.firedValue != null ? ` at ${a.kind === "pool" ? usdCompact(a.firedValue) : usd(a.firedValue)}` : ""}` : `Set ${a.madeAt.slice(0, 10)}`}
        </span>
      </Link>
      <button type="button" aria-label={`Remove the alert for ${a.symbol}`} onClick={() => remove(a.id)} className="press grid size-10 shrink-0 place-items-center rounded-full bg-raised">
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
    </li>
  );
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      <section aria-labelledby="live-title" className="rounded-card bg-card px-5 py-4">
        <h2 id="live-title" className="font-semibold">Waiting ({live.length})</h2>
        {live.length === 0 && <p className="py-3 text-muted">Nothing is waiting. Every alert you set has been reached.</p>}
        <ul>{live.map(row)}</ul>
      </section>
      <section aria-labelledby="fired-title" className="rounded-card bg-card px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="fired-title" className="font-semibold">Reached ({fired.length})</h2>
          {fired.length > 0 && (
            <button type="button" onClick={() => update((current) => current.filter((a) => !a.firedAt))} className="press min-h-9 rounded-full bg-raised px-3 text-sm font-semibold">
              Clear these
            </button>
          )}
        </div>
        {fired.length === 0 && <p className="py-3 text-muted">None reached yet.</p>}
        <ul>{fired.map(row)}</ul>
      </section>
    </div>
  );
}
