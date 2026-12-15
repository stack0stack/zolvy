"use client";

import { ArrowDownUp, Send, Store } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CURRENCIES, isCurrency, money, quickAmounts, type CurrencyCode } from "@/lib/pay";
import { useStoredText } from "@/lib/store";
import { useLocalMoney } from "./local-money";
import { PoweredBy } from "./powered-by";
import { StillTrying, useLoad } from "./use-load";

type Rates = { rates: Partial<Record<CurrencyCode, number>>; changes: Partial<Record<CurrencyCode, number>>; sol: Partial<Record<CurrencyCode, number>>; at: number | null };

const FIELD = "mt-1 min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 text-base outline-none focus-visible:border-brand-text";
/** A Solana transfer of a token costs 5,000 lamports in fees, plus a priority tip that is rarely above this. */
const FEE_SOL = 0.00001;

/** The network fee in the sender's money: "about Rp 25", or "under $0.01" when it rounds to nothing. */
function feeText(fee: number | null, code: CurrencyCode): string {
  if (fee == null) return "a fraction of a cent";
  if (/[1-9]/.test(money(fee, code))) return `about ${money(fee, code)}`;
  const cent = money(0.01, code);
  return `under ${/[1-9]/.test(cent) ? cent : money(1, code)}`;
}

function MoneyPick({ label, value, onChange }: { label: string; value: CurrencyCode; onChange: (c: CurrencyCode) => void }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as CurrencyCode)} className={FIELD}>
        {CURRENCIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Sending money to someone in another country through USDC on Solana: what they receive in their money at CoinGecko's
 * live rates, what the network charges, and one USDC in every money this app knows.
 */
export function Remit() {
  const mine = useLocalMoney();
  const [savedTo, saveTo] = useStoredText("zolvy:remit-to");
  const [fromPick, setFrom] = useState<CurrencyCode | null>(null);
  const [toPick, setTo] = useState<CurrencyCode | null>(null);
  const from = fromPick ?? mine.cur;
  const to = toPick ?? (isCurrency(savedTo) ? savedTo : from === "PHP" ? "USD" : "PHP");
  const [typed, setAmount] = useState<string | null>(null);
  const load = useLoad<Rates>("/api/pay/rates", 60_000);
  const r = load.data;
  // Until something is typed, the amount is a round number near 100 US dollars in the sender's money.
  const start = r?.rates[from] && r.rates.USD ? quickAmounts((r.rates[from]! / r.rates.USD!) * 10).slice(-1)[0] : 100;
  const amount = typed ?? String(start);
  const value = Number(amount.replace(",", "."));
  const a = r?.rates[from];
  const b = r?.rates[to];
  const usdc = a && value > 0 ? value / a : null;
  const receive = usdc != null && b ? usdc * b : null;
  const fee = r?.sol[from] ? FEE_SOL * r.sol[from]! : null;
  const time = r?.at ? new Date(r.at * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <form className="min-w-0 space-y-4 rounded-card bg-card p-5" onSubmit={(e) => e.preventDefault()}>
          <label className="block text-sm font-semibold">
            You send
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className={`${FIELD} tabular-nums`} />
          </label>
          {/* The answer right under the amount, so a phone shows it change while typing. From a laptop up it sits in the card beside. */}
          <p aria-live="polite" className="-mt-2 rounded-xl bg-raised px-3 py-2 text-sm tabular-nums lg:hidden">
            {!r ? "Loading the rates." : receive == null ? "Enter an amount above zero." : (
              <>
                They receive about <strong className="text-base">{money(receive, to)}</strong> <span className="text-muted">({CURRENCIES.find((c) => c.code === to)?.name})</span>
              </>
            )}
          </p>
          <MoneyPick label="In" value={from} onChange={setFrom} />
          <button type="button" onClick={() => { setFrom(to); setTo(from); saveTo(from); }} className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-raised px-4 text-sm font-semibold">
            <ArrowDownUp aria-hidden="true" className="size-4" /> Swap the two
          </button>
          <MoneyPick label="They get it in" value={to} onChange={(c) => { setTo(c); saveTo(c); }} />
        </form>

        <section aria-labelledby="remit-result" className="min-w-0 rounded-card bg-card p-5">
          {!r ? (
            <div className="space-y-3" aria-label="Loading rates">
              <div className="skeleton h-12 w-2/3 rounded-lg" />
              <div className="skeleton h-24 rounded-lg" />
              {load.failed >= 2 && <StillTrying retry={load.retry}>The rates are slow to arrive. Still trying.</StillTrying>}
            </div>
          ) : receive == null ? (
            <p className="text-muted">Enter an amount above zero.</p>
          ) : (
            <>
              <h2 id="remit-result" className="text-sm text-muted">They receive</h2>
              <p className="mt-1 font-display text-[40px] leading-tight font-bold tabular-nums">{money(receive, to)}</p>
              <p className="text-sm text-muted tabular-nums">for {money(value, from)} sent as {usdc!.toLocaleString("en-US", { maximumFractionDigits: 2 })} USDC</p>
              <ol className="mt-4 space-y-3">
                {[
                  ["Turn your money into USDC", `1 USDC = ${money(a!, from)}. An app or exchange that sells USDC charges its own fee on top.`],
                  ["Send it on Solana", `Arrives in seconds. The network fee is ${feeText(fee, from)}, whatever the amount.`],
                  ["They turn USDC into their money", `1 USDC = ${money(b!, to)}. Or they keep USDC, which holds its value in dollars.`],
                ].map(([title, text], i) => (
                  <li key={title} className="flex gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised font-semibold tabular-nums">{i + 1}</span>
                    <span>
                      <span className="block font-semibold">{title}</span>
                      <span className="block text-sm text-muted tabular-nums">{text}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Link href="/profile" className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-5 font-semibold text-white">
                  <Send aria-hidden="true" className="size-4" /> Send USDC from my wallet
                </Link>
                <Link href="/pay" className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-raised px-5 font-semibold">
                  <Store aria-hidden="true" className="size-4" /> Ask someone to pay me
                </Link>
              </div>
              <p className="mt-4 text-sm text-muted">Rates updated {time}. <PoweredBy /></p>
            </>
          )}
        </section>
      </div>

      {r && (
        <section aria-labelledby="usdc-world" className="rounded-card bg-card p-5">
          <h2 id="usdc-world" className="text-lg font-bold">One USDC around the world</h2>
          <p className="mt-1 text-sm text-muted">What one USDC (one US dollar) buys in each money today, and how that moved in 24 hours. A rise means that money got weaker against the dollar, so the moves are not coloured as good or bad.</p>
          <ul className="mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {CURRENCIES.filter((c) => c.code !== "USD" && r.rates[c.code]).map((c) => {
              const ch = r.changes[c.code] ?? null;
              return (
                <li key={c.code} className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold">{c.code}</span> <span className="text-muted">{c.name}</span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    {money(r.rates[c.code]!, c.code)}
                    <span className="ml-2 text-muted">{ch == null ? "" : `${ch > 0 ? "+" : ch < 0 ? "-" : ""}${Math.abs(ch).toFixed(2)}%`}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
