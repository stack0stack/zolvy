"use client";

import { BadgeCheck, Bot } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { shortAddress, usdCompact } from "@/lib/format";
import type { MemeBoard, MemeTrader } from "@/lib/traders";
import { FollowButton } from "./copy";
import { WalletAvatar } from "./wallet-avatar";

const VIEWS = [
  { id: "hand", label: "Trading by hand" },
  { id: "all", label: "Everyone, bots included" },
  { id: "named", label: "With a known name" },
] as const;
type View = (typeof VIEWS)[number]["id"];
const SORTS = [
  { id: "profit", label: "Most profit" },
  { id: "wins", label: "Most tokens won" },
  { id: "size", label: "Most money in" },
] as const;
type Sort = (typeof SORTS)[number]["id"];
const STEP = 15;
const FIRST = 20;

const signed = (v: number) => `${v >= 0 ? "+" : "−"}${usdCompact(Math.abs(v))}`;

/** The ranked list of memecoin traders, with a choice of who to include and what to rank by. */
export function TraderBoard({ board }: { board: MemeBoard }) {
  const [view, setView] = useState<View>("hand");
  const [sort, setSort] = useState<Sort>("profit");
  const [shown, setShown] = useState(FIRST);
  const by: Record<Sort, (t: MemeTrader) => number> = { profit: (t) => t.realizedUsd, wins: (t) => t.wins * 1e12 + t.realizedUsd, size: (t) => t.boughtUsd };
  const rows = [...board[view]].sort((a, b) => by[sort](b) - by[sort](a));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 py-2">
        <div role="group" aria-label="Who to list" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-raised p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => {
                setView(v.id);
                setShown(FIRST);
              }}
              className={`press min-h-9 shrink-0 rounded-full px-3 text-sm font-semibold transition-colors ${view === v.id ? "bg-card" : "text-muted"}`}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Rank by" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-raised p-1">
          {SORTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={sort === s.id} onClick={() => setSort(s.id)} className={`press min-h-9 shrink-0 rounded-full px-3 text-sm font-semibold transition-colors ${sort === s.id ? "bg-card" : "text-muted"}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 && (
        <p className="py-4 text-muted">
          {view === "named" ? "None of today's top traders carries a name in CoinGecko's records right now. Names appear when a known wallet trades one of these tokens." : "No wallet shows a realised profit on these tokens right now."}
        </p>
      )}
      <ol>
        {rows.slice(0, shown).map((t, i) => (
          <TraderRow key={t.wallet} trader={t} rank={i + 1} />
        ))}
      </ol>
      {rows.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + STEP)} className="flex min-h-12 w-full items-center justify-center border-t border-line font-semibold text-brand-text">
          More ({rows.length - shown} left)
        </button>
      )}
    </>
  );
}

export function TraderRow({ trader: t, rank }: { trader: MemeTrader; rank?: number }) {
  const label = t.name ?? shortAddress(t.wallet);
  return (
    <li className="anim-in flex gap-3 border-b border-line py-3 last:border-b-0" style={{ "--i": ((rank ?? 1) - 1) % STEP } as React.CSSProperties}>
      {rank != null && <span className="w-6 shrink-0 pt-2 text-right text-sm text-muted tabular-nums">{rank}</span>}
      <Link href={`/w/${t.wallet}`} aria-label={`Open ${label}`} className="shrink-0">
        <WalletAvatar address={t.wallet} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <Link href={`/w/${t.wallet}`} className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className={`truncate font-semibold ${t.name ? "" : "font-mono text-[15px]"}`}>{label}</span>
              {t.name && <BadgeCheck aria-label="Name from CoinGecko's address labels" className="size-4 shrink-0 text-brand-text" />}
              {!t.byHand && (
                <span className="flex shrink-0 items-center gap-1 rounded-md bg-raised px-1.5 py-0.5 text-[11px] font-medium text-muted">
                  <Bot aria-hidden="true" className="size-3" />
                  Trades like a bot
                </span>
              )}
            </span>
            <span className="block truncate text-[13px] text-muted">
              {t.name ? `${shortAddress(t.wallet)} · ` : ""}won on {t.wins} of {t.tokens.length} · {t.trades.toLocaleString("en-US")} trades · put in {usdCompact(t.boughtUsd)}
            </span>
          </Link>
          <span className={`shrink-0 pt-0.5 font-display font-bold tracking-tight ${t.realizedUsd > 0 ? "text-up" : t.realizedUsd < 0 ? "text-down" : ""}`}>{signed(t.realizedUsd)}</span>
          <span className="hidden shrink-0 sm:block">
            <FollowButton address={t.wallet} name={t.name ?? undefined} small />
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {t.tokens.map((k) => (
            <Link key={k.address} href={`/t/${k.address}`} className="rounded-full bg-raised px-2 py-0.5 text-[12px] whitespace-nowrap">
              <span className="font-semibold">{k.symbol}</span> <span className={k.realizedUsd > 0 ? "text-up" : k.realizedUsd < 0 ? "text-down" : "text-muted"}>{signed(k.realizedUsd)}</span>
            </Link>
          ))}
          <span className="ml-auto sm:hidden">
            <FollowButton address={t.wallet} name={t.name ?? undefined} small />
          </span>
        </div>
      </div>
    </li>
  );
}
