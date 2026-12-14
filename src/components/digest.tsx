"use client";

import { CalendarPlus, Copy, Share2, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { isAddress } from "@/lib/address";
import type { Digest } from "@/lib/digest";
import { shortAddress } from "@/lib/format";
import { MoneySelect, useLocalMoney } from "./local-money";
import { PoweredBy } from "./powered-by";
import { Logo } from "./token-input";
import { StillTrying, useLoad } from "./use-load";
import { useWallet } from "./wallet-provider";

const BTN = "press inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-raised px-4 font-semibold whitespace-nowrap";
const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`;
const day = (s: number) => new Date(s * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** The week in plain sentences, worked out from the numbers. No model writes them, so they never say more than the data. */
export function digestWords(d: Digest, fmt: (usd: number) => string): string[] {
  const out: string[] = [];
  if (d.valueUsd == null) out.push("CoinGecko has no balance for this wallet yet.");
  else if (d.weekAgoUsd != null && d.weekAgoUsd > 0) {
    const change = d.valueUsd - d.weekAgoUsd;
    const p = (change / d.weekAgoUsd) * 100;
    out.push(
      Math.abs(p) < 0.5
        ? `Your wallet is worth ${fmt(d.valueUsd)}, about the same as a week ago.`
        : `Your wallet is worth ${fmt(d.valueUsd)}, ${change > 0 ? "up" : "down"} ${fmt(Math.abs(change))} (${pct(p)}) on what the same tokens were worth a week ago.`,
    );
  } else out.push(`Your wallet is worth ${fmt(d.valueUsd)}.`);
  const moved = d.holdings.filter((h) => h.weekAgoUsd != null).map((h) => ({ ...h, delta: h.valueUsd - (h.weekAgoUsd ?? 0) }));
  const up = [...moved].sort((a, b) => b.delta - a.delta)[0];
  const down = [...moved].sort((a, b) => a.delta - b.delta)[0];
  if (up && up.delta >= 1) out.push(`The biggest lift came from ${up.symbol}, which added ${fmt(up.delta)} as its price moved ${pct(up.changePct ?? 0)}.`);
  if (down && down.delta <= -1) out.push(`The biggest drag was ${down.symbol}, which took off ${fmt(Math.abs(down.delta))} (${pct(down.changePct ?? 0)}).`);
  const w = d.week;
  if (w.buys + w.sells === 0) out.push("You made no token trades this week.");
  else {
    const since = d.tradesFrom ? ` since ${new Date(`${d.tradesFrom}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" })} (the latest 500)` : " this week";
    out.push(`You made ${w.buys + w.sells} token trade${w.buys + w.sells === 1 ? "" : "s"}${since}: ${w.buys} buy${w.buys === 1 ? "" : "s"} for ${fmt(w.boughtUsd)} and ${w.sells} sale${w.sells === 1 ? "" : "s"} for ${fmt(w.soldUsd)}.`);
    if (w.sells > 0 && Math.abs(w.realizedUsd) >= 0.5) out.push(`Your sales ${w.realizedUsd > 0 ? "made" : "lost"} ${fmt(Math.abs(w.realizedUsd))} against what you paid.`);
  }
  if (d.unrealizedUsd != null && Math.abs(d.unrealizedUsd) >= 1) out.push(`On what you still hold, you are ${d.unrealizedUsd > 0 ? "up" : "down"} ${fmt(Math.abs(d.unrealizedUsd))} on what you paid.`);
  if (d.thin.length) {
    const total = d.thin.reduce((s, t) => s + t.valueUsd, 0);
    out.push(`Worth a look: ${fmt(total)} sits in ${d.thin.map((t) => t.symbol).slice(0, 3).join(", ")}, which ${d.thin.length === 1 ? "has" : "have"} under $50,000 in pools and can be hard to sell.`);
  }
  for (const x of d.doubled.slice(0, 2)) out.push(`${x.symbol} is worth ${x.multiple.toFixed(1)} times what you paid for it.`);
  return out;
}

/** A calendar file with a weekly event that opens this digest, so the reminder lives in the reader's own calendar. */
function reminderFile(address: string): string {
  const url = `${window.location.origin}/digest?address=${address}`;
  const start = new Date();
  start.setDate(start.getDate() + ((8 - start.getDay()) % 7 || 7));
  start.setHours(9, 0, 0, 0);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const end = new Date(start.getTime() + 15 * 60_000);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Zolvy//Weekly digest//EN", "BEGIN:VEVENT",
    `UID:zolvy-digest-${address}@zolvy`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    "RRULE:FREQ=WEEKLY", "SUMMARY:Your Zolvy weekly wallet digest", `DESCRIPTION:Your week on Solana in plain words: ${url}`, `URL:${url}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

export function WeeklyDigest({ initial }: { initial?: string }) {
  const { entries, active } = useWallet();
  const [typed, setTyped] = useState(initial ?? "");
  const [picked, setAddress] = useState<string | null>(initial && isAddress(initial) ? initial : null);
  const address = picked ?? active?.address ?? null;
  const money = useLocalMoney();
  const load = useLoad<Digest>(address ? `/api/digest?address=${address}` : null);
  const [copied, setCopied] = useState(false);

  const d = load.data && load.data.address === address ? load.data : null;
  const lines = d ? digestWords(d, money.fmt) : [];
  const title = d ? `My week on Solana, ${day(d.from)} to ${day(d.to)}` : "";
  const text = d ? `${title}\n\n${lines.join("\n")}\n\nMade with Zolvy. Data from CoinGecko.` : "";
  const change = d && d.valueUsd != null && d.weekAgoUsd ? d.valueUsd - d.weekAgoUsd : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <form
          className="flex w-full min-w-0 gap-2 sm:w-auto sm:flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (isAddress(typed.trim())) setAddress(typed.trim());
          }}
        >
          <label className="sr-only" htmlFor="digest-address">Wallet address</label>
          <input id="digest-address" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Paste any Solana wallet address" spellCheck={false} autoComplete="off" className="min-h-12 min-w-0 flex-1 rounded-full border border-line bg-card px-4 font-mono text-[15px] outline-none focus-visible:border-brand-text" />
          <button type="submit" disabled={!isAddress(typed.trim())} className="press min-h-12 shrink-0 rounded-full bg-brand px-5 font-semibold text-white disabled:opacity-50">Show the week</button>
        </form>
        <MoneySelect cur={money.cur} onChange={money.setCur} />
      </div>
      {entries.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Your wallets">
          {entries.map((e) => (
            <button key={e.id} type="button" onClick={() => setAddress(e.address)} aria-pressed={address === e.address} className={`press min-h-10 rounded-full px-4 text-sm font-semibold ${address === e.address ? "bg-brand text-white" : "bg-raised"}`}>
              {e.name}
            </button>
          ))}
        </div>
      )}

      {!address ? (
        <div className="rounded-card bg-card p-5">
          <p className="font-semibold">Pick a wallet to see its week.</p>
          <p className="mt-1 text-sm text-muted">
            Paste any address above, or <Link href="/profile" className="font-semibold text-brand-text underline underline-offset-2">connect or create a wallet</Link> to see your own every week.
          </p>
        </div>
      ) : !d ? (
        load.failed && load.final ? (
          <p className="rounded-card bg-card p-5 font-semibold text-down">{load.message}</p>
        ) : (
          <div className="space-y-3" aria-label="Loading the week">
            <div className="skeleton h-36 rounded-card" />
            <div className="skeleton h-48 rounded-card" />
            {load.failed >= 2 && <StillTrying retry={load.retry}>The wallet data is slow to arrive. Still trying.</StillTrying>}
          </div>
        )
      ) : (
        <>
          <section className="rounded-card bg-card p-5" aria-labelledby="week-title">
            <p id="week-title" className="text-sm text-muted">
              {shortAddress(d.address)}, {day(d.from)} to {day(d.to)}
            </p>
            <p className="mt-1 font-display text-[40px] leading-tight font-bold tabular-nums">{money.fmt(d.valueUsd)}</p>
            {change != null && d.weekAgoUsd ? (
              <p className={`mt-1 flex items-center gap-1.5 font-semibold tabular-nums ${change > 0 ? "text-up" : change < 0 ? "text-down" : "text-muted"}`}>
                {change >= 0 ? <TrendingUp aria-hidden="true" className="size-4" /> : <TrendingDown aria-hidden="true" className="size-4" />}
                {change >= 0 ? "+" : "−"}
                {money.fmt(Math.abs(change))} ({pct((change / d.weekAgoUsd) * 100)}) in 7 days
              </p>
            ) : null}
            <h2 className="mt-5 text-lg font-bold">Your week in plain words</h2>
            <ul className="mt-2 space-y-2">
              {lines.map((l) => (
                <li key={l} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-brand-text" />
                  <span>{l}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className={BTN} onClick={async () => { await navigator.clipboard.writeText(text).catch(() => undefined); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
                <Copy aria-hidden="true" className="size-4" /> {copied ? "Copied" : "Copy as text"}
              </button>
              <button type="button" className={BTN} onClick={() => { if (navigator.share) navigator.share({ title, text }).catch(() => undefined); else navigator.clipboard.writeText(text).catch(() => undefined); }}>
                <Share2 aria-hidden="true" className="size-4" /> Share
              </button>
              <a className={BTN} download="zolvy-weekly-digest.ics" href={`data:text/calendar;charset=utf-8,${encodeURIComponent(reminderFile(d.address))}`}>
                <CalendarPlus aria-hidden="true" className="size-4" /> Remind me every Monday
              </a>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-card bg-card p-5" aria-labelledby="moved">
              <h2 id="moved" className="text-lg font-bold">What moved it</h2>
              <p className="text-sm text-muted">Each holding now against the same amount a week ago.</p>
              {d.holdings.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No holdings worth a dollar or more.</p>
              ) : (
                <ul className="mt-2">
                  {d.holdings.map((h) => {
                    const delta = h.weekAgoUsd != null ? h.valueUsd - h.weekAgoUsd : null;
                    return (
                      <li key={h.address} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
                        <Logo image={h.image} letter={h.symbol.slice(0, 1)} />
                        <Link href={`/t/${h.address}`} className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{h.symbol}</span>
                          <span className="block text-[13px] text-muted tabular-nums">{money.fmt(h.valueUsd)} now</span>
                        </Link>
                        <span className={`shrink-0 text-right font-semibold tabular-nums ${delta == null ? "text-muted" : delta > 0 ? "text-up" : delta < 0 ? "text-down" : "text-muted"}`}>
                          {delta == null ? "No price a week ago" : `${delta >= 0 ? "+" : "−"}${money.fmt(Math.abs(delta))}`}
                          {h.changePct != null && <span className="block text-[13px] font-normal">{pct(h.changePct)}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <section className="min-w-0 rounded-card bg-card p-5" aria-labelledby="trades-week">
              <h2 id="trades-week" className="text-lg font-bold">Trades this week</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3">
                {[
                  ["Buys", `${d.week.buys}`, money.fmt(d.week.boughtUsd)],
                  ["Sales", `${d.week.sells}`, money.fmt(d.week.soldUsd)],
                  ["Profit from sales", money.fmt(d.week.realizedUsd), "against what you paid"],
                  ["Open profit", d.unrealizedUsd != null ? money.fmt(d.unrealizedUsd) : "Not known", "on what you hold"],
                ].map(([k, v, note]) => (
                  <div key={k} className="rounded-[14px] bg-raised p-3">
                    <dt className="text-sm text-muted">{k}</dt>
                    <dd className="mt-0.5 text-lg font-bold whitespace-nowrap tabular-nums sm:text-xl">{v}</dd>
                    <dd className="text-[13px] text-muted tabular-nums">{note}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm text-muted">
                See every day on the <Link href="/pnl" className="font-semibold text-brand-text underline underline-offset-2">PnL calendar</Link>, or the gains for your tax return in the <Link href={`/tax?address=${d.address}`} className="font-semibold text-brand-text underline underline-offset-2">tax report</Link>.
              </p>
            </section>
          </div>
          <p className="text-sm text-muted">
            Week-ago values price the tokens held now at their price seven days ago; trades in the week are counted separately. <PoweredBy />
          </p>
        </>
      )}
    </div>
  );
}
