"use client";

import { Users, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { shortAddress, usd } from "@/lib/format";
import { useStoredList } from "@/lib/store";
import type { WalletTrade } from "@/lib/traders";
import { useFollows } from "./copy";
import { WalletAvatar } from "./wallet-avatar";
import { getJson } from "@/lib/get-json";

const SEEN = "zolvy.follow-seen.v1";
const TOLD = "zolvy.together-told.v1";
type Together = { token: string; symbol: string; count: number };

/**
 * Watches the wallets the user follows while the app is open. A new trade shows a small
 * notice with a Copy link and counts on the Copy trade menu item. Nothing runs when the app is closed.
 */
export function FollowWatcher() {
  const { follows } = useFollows();
  const { update: setUnread } = useStoredList<string>("zolvy.unread.v1", 99);
  const [toasts, setToasts] = useState<WalletTrade[]>([]);
  const [together, setTogether] = useState<Together[]>([]);
  const addresses = follows.map((f) => f.address).join(",");

  useEffect(() => {
    if (!addresses) return;
    let cancelled = false;
    const check = () =>
      getJson(`/api/wallet-trades?addresses=${addresses}`)
        .then((json: { trades: WalletTrade[] }) => {
          if (cancelled || json.trades.length === 0) return;
          // Two or more followed wallets buying the same token inside a day is worth a notice of its own, told once.
          const since = Date.now() - 86_400_000;
          const groups = new Map<string, { symbol: string; wallets: Set<string> }>();
          for (const t of json.trades) {
            if (t.side !== "buy" || Date.parse(t.at) < since) continue;
            const g = groups.get(t.token) ?? { symbol: t.symbol, wallets: new Set<string>() };
            g.wallets.add(t.wallet);
            groups.set(t.token, g);
          }
          let told: string[] = [];
          try {
            told = JSON.parse(localStorage.getItem(TOLD) ?? "[]") as string[];
          } catch {
            told = [];
          }
          const found = [...groups.entries()].filter(([token, g]) => g.wallets.size >= 2 && !told.includes(`${token}:${g.wallets.size}`));
          if (found.length > 0) {
            localStorage.setItem(TOLD, JSON.stringify([...found.map(([token, g]) => `${token}:${g.wallets.size}`), ...told].slice(0, 80)));
            setTogether(found.slice(0, 2).map(([token, g]) => ({ token, symbol: g.symbol, count: g.wallets.size })));
          }
          const newest = json.trades[0].at;
          const seen = localStorage.getItem(SEEN);
          localStorage.setItem(SEEN, newest);
          // The first look only sets the starting point, so old trades never arrive as "new".
          if (!seen) return;
          const fresh = json.trades.filter((t) => t.at > seen);
          if (fresh.length === 0) return;
          setUnread((current) => [...fresh.map((t) => t.id), ...current.filter((id) => !fresh.some((t) => t.id === id))]);
          setToasts((current) => [...fresh.slice(0, 3), ...current].slice(0, 3));
        })
        .catch(() => undefined);
    check();
    const timer = setInterval(check, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [addresses, setUnread]);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => setToasts((current) => current.slice(0, -1)), 9000);
    return () => clearTimeout(timer);
  }, [toasts]);

  useEffect(() => {
    if (together.length === 0) return;
    const timer = setTimeout(() => setTogether([]), 14_000);
    return () => clearTimeout(timer);
  }, [together]);

  if (toasts.length === 0 && together.length === 0) return null;
  const names = new Map(follows.map((f) => [f.address, f.name]));
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-[340px] lg:bottom-4">
      {together.map((g) => (
        <div key={g.token} className="sheet-in flex items-center gap-3 rounded-card border border-line bg-card p-3 shadow-xl">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white">
            <Users className="size-4" />
          </span>
          <p className="min-w-0 flex-1 text-sm">
            <span className="block font-semibold">{g.count} traders you follow bought {g.symbol}</span>
            <span className="block text-muted">Inside the last 24 hours.</span>
          </p>
          <Link href={`/t/${g.token}`} onClick={() => setTogether((current) => current.filter((x) => x.token !== g.token))} className="press flex min-h-10 shrink-0 items-center rounded-full bg-raised px-4 text-sm font-semibold">
            Check it
          </Link>
          <button type="button" aria-label="Dismiss" onClick={() => setTogether((current) => current.filter((x) => x.token !== g.token))} className="press grid size-9 shrink-0 place-items-center rounded-full bg-raised">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ))}
      {toasts.map((t) => (
        <div key={t.id} className="sheet-in flex items-center gap-3 rounded-card border border-line bg-card p-3 shadow-xl">
          <WalletAvatar address={t.wallet} size={32} />
          <p className="min-w-0 flex-1 text-sm">
            <span className="block truncate font-semibold">{names.get(t.wallet) ?? shortAddress(t.wallet)}</span>
            <span className="block truncate">
              <span className={t.side === "buy" ? "text-up" : "text-down"}>{t.side === "buy" ? "Bought" : "Sold"}</span> {t.symbol} for {usd(t.usd)}
            </span>
          </p>
          <Link
            href={`/t/${t.token}?copy=${t.side}&from=${t.wallet}${t.usd ? `&usd=${Math.round(t.usd * 100) / 100}` : ""}${t.priceThen ? `&then=${t.priceThen}` : ""}#swap`}
            onClick={() => setToasts((current) => current.filter((x) => x.id !== t.id))}
            className="press flex min-h-10 shrink-0 items-center rounded-full bg-brand px-4 text-sm font-semibold text-white"
          >
            Copy
          </Link>
          <button type="button" aria-label="Dismiss" onClick={() => setToasts((current) => current.filter((x) => x.id !== t.id))} className="press grid size-9 shrink-0 place-items-center rounded-full bg-raised">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
