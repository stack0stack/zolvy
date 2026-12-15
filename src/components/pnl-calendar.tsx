"use client";

import { ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { isAddress } from "@/lib/address";
import { shortAddress, usdCompact } from "@/lib/format";
import { shareCard } from "@/lib/share-card";
import type { PnlCalendar as WalletPnl, PnlDay } from "@/lib/traders";
import { WalletAvatar } from "./wallet-avatar";
import { useWallet } from "./wallet-provider";
import { StillTrying, useLoad } from "./use-load";

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const signed = (v: number) => `${v >= 0 ? "+" : "−"}${usdCompact(Math.abs(v))}`;
/** The same figure in as few characters as it takes, for a day square on a phone: +343, −2.8K, +1.1M. */
const tiny = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: Math.abs(v) >= 1000 ? 1 : 0 })}`;
const toneOf = (v: number) => (v > 0 ? "up" : v < 0 ? "down" : "flat") as "up" | "down" | "flat";
const TEXT = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const monthName = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

function shift(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

/** Realised profit per day across the user's wallets, as a month calendar. With ?address= it shows that one wallet instead. */
export function PnlCalendar() {
  const { entries, ready } = useWallet();
  const asked = useSearchParams().get("address");
  const guest = isAddress(asked) ? asked : null;
  const addresses = guest ? [guest] : [...new Set(entries.map((e) => e.address))];
  const key = addresses.join(",");

  const load = useLoad<{ wallets: WalletPnl[] }>(key ? `/api/pnl-calendar?addresses=${key}` : null);
  const current = load.data;
  if (!ready) return <div className="skeleton h-[520px] w-full rounded-[14px]" aria-label="Loading calendar" />;
  if (entries.length === 0 && !guest) {
    return (
      <div className="rounded-card bg-card p-5">
        <p className="font-semibold">Add a wallet to see your calendar</p>
        <p className="mt-1 text-muted">The calendar adds up the realised profit of every wallet you connect, create or import, one square per day.</p>
        <Link href="/profile" className="press mt-4 inline-flex min-h-12 items-center rounded-full bg-brand px-6 font-semibold text-white">Add a wallet</Link>
      </div>
    );
  }
  if (!current) {
    return (
      <>
        {load.failed >= 2 && <StillTrying retry={load.retry} className="mb-3 rounded-card bg-card p-4">Profit data is slow to arrive.</StillTrying>}
        <div className="skeleton h-[520px] w-full rounded-[14px]" aria-label="Loading profit data" />
      </>
    );
  }

  return (
    <>
      {guest && (
        <p className="mb-3 flex flex-wrap items-center gap-2 rounded-card bg-card p-4 text-sm">
          <WalletAvatar address={guest} size={28} />
          <span>
            Showing trader <Link href={`/w/${guest}`} className="font-mono font-semibold text-brand-text underline underline-offset-2">{shortAddress(guest)}</Link>, not your own wallets.
          </span>
          <Link href="/pnl" className="ml-auto font-semibold text-brand-text underline underline-offset-2">Show my wallets</Link>
        </p>
      )}
      <PnlBoard wallets={current.wallets} names={Object.fromEntries(entries.map((e) => [e.address, e.name]))} />
    </>
  );
}

/**
 * The month grid with its summary. Takes the data as it is, so a page that already has it
 * (a trader's page) shows the calendar at once, with nothing to press and nothing to wait for.
 */
export function PnlBoard({ wallets, names = {}, single = false }: { wallets: WalletPnl[]; names?: Record<string, string>; single?: boolean }) {
  const [off, setOff] = useState<string[]>([]);
  const [month, setMonth] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setToday(new Date().toISOString().slice(0, 10)), 0);
    return () => clearTimeout(timer);
  }, []);

  const picked = useMemo(() => wallets.filter((w) => !off.includes(w.address)), [wallets, off]);
  const byDate = useMemo(() => {
    const map = new Map<string, PnlDay>();
    for (const wallet of picked) {
      for (const d of wallet.days) {
        const sum = map.get(d.date) ?? { date: d.date, realizedUsd: 0, buys: 0, sells: 0, boughtUsd: 0, soldUsd: 0 };
        sum.realizedUsd += d.realizedUsd;
        sum.buys += d.buys;
        sum.sells += d.sells;
        sum.boughtUsd += d.boughtUsd;
        sum.soldUsd += d.soldUsd;
        map.set(d.date, sum);
      }
    }
    return map;
  }, [picked]);

  const dates = [...byDate.keys()].sort();
  const latest = dates.length ? dates[dates.length - 1].slice(0, 7) : null;
  const thisMonth = today ? today.slice(0, 7) : (latest ?? "1970-01");
  const shown = month ?? latest ?? thisMonth;
  const earliest = dates.length ? dates[0].slice(0, 7) : thisMonth;
  const [year, mon] = shown.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, mon - 1, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: daysInMonth }, (_, i) => byDate.get(`${shown}-${String(i + 1).padStart(2, "0")}`) ?? null);
  const active = cells.filter((c): c is PnlDay => c !== null);
  const total = active.reduce((sum, d) => sum + d.realizedUsd, 0);
  const best = active.reduce<PnlDay | null>((b, d) => (!b || d.realizedUsd > b.realizedUsd ? d : b), null);
  const worst = active.reduce<PnlDay | null>((w, d) => (!w || d.realizedUsd < w.realizedUsd ? d : w), null);
  const greenDays = active.filter((d) => d.realizedUsd > 0).length;
  const trades = active.reduce((sum, d) => sum + d.buys + d.sells, 0);
  const peak = Math.max(1, ...active.map((d) => Math.abs(d.realizedUsd)));
  const unpriced = picked.reduce((sum, w) => sum + w.unpricedSells, 0);
  const from = picked.map((w) => w.from).filter((v): v is string => v !== null).sort()[0];

  // The week: the 7 days up to today against the 7 before them.
  const dayKey = (back: number) => (today ? new Date(Date.parse(`${today}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10) : "");
  const span = (from: number, to: number) => {
    let sum = 0;
    let count = 0;
    let green = 0;
    for (let back = from; back < to; back++) {
      const d = byDate.get(dayKey(back));
      if (!d) continue;
      sum += d.realizedUsd;
      count += d.buys + d.sells;
      if (d.realizedUsd > 0) green += 1;
    }
    return { sum, count, green };
  };
  const week = today ? span(0, 7) : null;
  const before = today ? span(7, 14) : null;

  async function share() {
    setShareNote(null);
    try {
      const how = await shareCard({
        title: `Realised profit, ${monthName(shown)}`,
        big: signed(total),
        tone: toneOf(total),
        lines: [
          `${picked.length} wallet${picked.length === 1 ? "" : "s"}, ${trades} trades, ${greenDays} of ${active.length} days in profit`,
          best ? `Best day ${best.date.slice(5)}: ${signed(best.realizedUsd)}` : "",
        ].filter(Boolean),
      });
      setShareNote(how === "saved" ? "Picture saved to your downloads." : null);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setShareNote("The picture could not be shared. Try again.");
    }
  }

  return (
    <div className={`grid grid-cols-1 gap-4 lg:items-start ${single ? "lg:grid-cols-[minmax(0,1fr)_280px]" : "lg:grid-cols-[minmax(0,1fr)_320px]"}`}>
      <section id="calendar" aria-labelledby="cal-title" className="rounded-card bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Previous month" disabled={shown <= earliest} onClick={() => setMonth(shift(shown, -1))} className="press grid size-11 place-items-center rounded-full bg-raised disabled:opacity-40">
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
          {/* avoid-ai-design-ignore: SD5 (a small label above the month, not an accent) */}
          <h2 id="cal-title" className="text-center font-display text-lg font-bold tracking-tight">
            {single && <span className="block font-sans text-[12px] font-medium tracking-normal text-muted">PnL calendar</span>}
            {monthName(shown)}
          </h2>
          <button type="button" aria-label="Next month" disabled={shown >= thisMonth} onClick={() => setMonth(shift(shown, 1))} className="press grid size-11 place-items-center rounded-full bg-raised disabled:opacity-40">
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[12px] text-muted" aria-hidden="true">
          {WEEK.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <ol className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: lead }, (_, i) => (
            <li key={`pad-${i}`} aria-hidden="true" />
          ))}
          {cells.map((day, i) => {
            const date = `${shown}-${String(i + 1).padStart(2, "0")}`;
            const tone = day ? toneOf(day.realizedUsd) : "flat";
            const strength = day ? 0.12 + 0.4 * (Math.abs(day.realizedUsd) / peak) : 0;
            const tint = tone === "up" ? `rgb(61 203 138 / ${strength})` : tone === "down" ? `rgb(240 97 109 / ${strength})` : undefined;
            return (
              <li
                key={date}
                className={`anim-in flex flex-col justify-between rounded-lg p-1.5 text-left ${single ? "min-h-[52px] lg:min-h-[58px]" : "aspect-square min-h-11"} ${day ? "" : "bg-raised/40"} ${date === today ? "outline outline-2 outline-brand-text" : ""}`}
                style={{ backgroundColor: tint, "--i": i % 12 } as React.CSSProperties}
                aria-label={day ? `${date}: ${signed(day.realizedUsd)} realised, ${day.buys + day.sells} trades` : `${date}: no trades`}
              >
                <span className="text-[12px] text-muted">{i + 1}</span>
                {day && (
                  <span className={`truncate text-[11px] font-semibold sm:text-[13px] ${TEXT[tone]}`}>
                    <span className="sm:hidden">{tiny(day.realizedUsd)}</span>
                    <span className="hidden sm:inline">{signed(day.realizedUsd)}</span>
                  </span>
                )}
                {day && single && <span className="hidden truncate text-[11px] text-muted sm:block">{day.buys + day.sells} trades</span>}
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-[13px] text-muted">
          Days are in UTC. Estimated: each sale is compared with that wallet&apos;s average buy price for the token, from CoinGecko wallet data.
          {from ? ` Covers ${single ? "the wallet's" : "each wallet's"} trades of the last 30 days (up to 1,500), back to ${from}.` : ""}
          {unpriced > 0 ? ` ${unpriced} sale${unpriced === 1 ? "" : "s"} had no known buy price and count as zero.` : ""}
        </p>
      </section>

      <div className="flex flex-col gap-4">
        {week && before && (
          <section id="week" aria-labelledby="week-title" className="rounded-card bg-card p-5">
            <h2 id="week-title" className="text-sm font-medium text-muted">The last 7 days</h2>
            <p className={`mt-1 font-display text-2xl leading-none font-bold tracking-tight ${TEXT[toneOf(week.sum)]}`}>{week.count ? signed(week.sum) : "No trades"}</p>
            <p className="mt-2 text-sm">
              {week.count === 0
                ? "Nothing was traded this week."
                : `${week.count} trades, ${week.green} ${week.green === 1 ? "day" : "days"} in profit. ${
                    before.count === 0 ? "The week before had no trades to compare with." : `The 7 days before made ${signed(before.sum)}, so this week is ${signed(week.sum - before.sum)} against it.`
                  }`}
            </p>
          </section>
        )}
        <section id="month" aria-labelledby="month-title" className="rounded-card bg-card p-5">
          <h2 id="month-title" className="text-sm font-medium text-muted">Realised in {monthName(shown)}</h2>
          <p className={`mt-1 font-display text-[34px] leading-none font-bold tracking-tight ${TEXT[toneOf(total)]}`}>{active.length ? signed(total) : "No trades"}</p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row label="Days in profit" value={active.length ? `${greenDays} of ${active.length}` : "0"} />
            <Row label="Best day" value={best ? `${best.date.slice(5)}: ${signed(best.realizedUsd)}` : "None"} />
            <Row label="Worst day" value={worst ? `${worst.date.slice(5)}: ${signed(worst.realizedUsd)}` : "None"} />
            <Row label="Trades" value={String(trades)} />
            <Row label="Bought" value={usdCompact(active.reduce((s, d) => s + d.boughtUsd, 0))} />
            <Row label="Sold" value={usdCompact(active.reduce((s, d) => s + d.soldUsd, 0))} />
          </dl>
          <button type="button" disabled={active.length === 0} onClick={share} className="press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white disabled:opacity-50">
            <Share2 aria-hidden="true" className="size-4" />
            Share this month
          </button>
          {shareNote && <p role="status" className="mt-2 text-sm text-muted">{shareNote}</p>}
        </section>

        {!single && (
          <section id="wallets" aria-labelledby="pw-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="pw-title" className="font-semibold">Wallets counted</h2>
            <ul className="mt-1">
              {wallets.map((w) => {
                const on = !off.includes(w.address);
                const sum = w.days.filter((d) => d.date.startsWith(shown)).reduce((s, d) => s + d.realizedUsd, 0);
                return (
                  <li key={w.address} className="border-b border-line last:border-b-0">
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
                      <input type="checkbox" checked={on} onChange={() => setOff(on ? [...off, w.address] : off.filter((a) => a !== w.address))} className="size-5 shrink-0" />
                      <WalletAvatar address={w.address} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{names[w.address] ?? shortAddress(w.address)}</span>
                        <span className="block text-[12px] text-muted">{w.trades} trades on record</span>
                      </span>
                      <span className={`text-sm font-semibold ${TEXT[toneOf(sum)]}`}>{sum === 0 ? "$0" : signed(sum)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
