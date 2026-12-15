"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { isAddress } from "@/lib/address";
import { shortAddress } from "@/lib/format";
import { money, type CurrencyCode } from "@/lib/pay";
import { gains, rateFinder, toCsv, totals, type Method, type TaxTrade } from "@/lib/tax-calc";
import { MoneySelect, useLocalMoney } from "./local-money";
import { PoweredBy } from "./powered-by";
import { StillTrying, useLoad } from "./use-load";
import { useWallet } from "./wallet-provider";
import { useFitPlaceholder } from "./fit-placeholder";

/** From longest to shortest; the longest that fits the box is shown. */
const HINTS = ["Paste any Solana wallet address", "Paste a wallet address", "Wallet address"] as const;

type Data = { address: string; year: number; cur: CurrencyCode; trades: TaxTrade[]; symbols: Record<string, string>; oldest: string | null; capped: boolean; rates: Record<string, number> };

const BTN = "press inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-raised px-4 font-semibold whitespace-nowrap";
const THIS_YEAR = new Date().getUTCFullYear();
const YEARS = Array.from({ length: THIS_YEAR - 2021 + 1 }, (_, i) => THIS_YEAR - i);
const amt = (n: number) => n.toLocaleString("en-US", { maximumSignificantDigits: 6 });

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TaxReport({ initial }: { initial?: string }) {
  const { entries, active } = useWallet();
  const [typed, setTyped] = useState(initial ?? "");
  const field = useRef<HTMLInputElement>(null);
  const hint = useFitPlaceholder(field, HINTS);
  const [picked, setAddress] = useState<string | null>(initial && isAddress(initial) ? initial : null);
  const address = picked ?? active?.address ?? null;
  const [year, setYear] = useState(THIS_YEAR);
  const [method, setMethod] = useState<Method>("fifo");
  const { cur, setCur } = useLocalMoney();
  const url = address ? `/api/tax?address=${address}&cur=${cur}&year=${year}` : null;
  const load = useLoad<Data>(url);
  const d = load.data && load.data.address === address && load.data.year === year && load.data.cur === cur ? load.data : null;

  const report = useMemo(() => {
    if (!d) return null;
    const rateOn = rateFinder(d.rates);
    const { disposals, unpriced } = gains(d.trades, rateOn, method);
    const inYear = disposals.filter((x) => x.at.startsWith(String(year)));
    return { rateOn, inYear, unpriced, sum: totals(inYear) };
  }, [d, method, year]);

  const sym = (mint: string) => d?.symbols[mint] ?? shortAddress(mint);
  const m = (v: number | null) => (v == null ? "Not known" : money(v, cur).replace("-", "-"));

  function gainsCsv() {
    if (!d || !report) return;
    const rows: (string | number)[][] = [["Date (UTC)", "Asset", "Asset address", "Amount sold", `Proceeds (${cur})`, `Cost basis (${cur})`, `Gain or loss (${cur})`, "Days held", "Amount with no buy found", "Transaction"]];
    for (const x of report.inYear) {
      rows.push([x.at.replace("T", " ").replace("Z", ""), sym(x.mint), x.mint, x.amount, x.proceeds.toFixed(2), x.cost == null ? "" : x.cost.toFixed(2), x.gain == null ? "" : x.gain.toFixed(2), x.days == null ? "" : Math.round(x.days), x.unmatched || "", x.tx]);
    }
    download(`zolvy-gains-${year}-${method}-${cur}.csv`, toCsv(rows));
  }

  function tradesCsv() {
    if (!d || !report) return;
    const rows: (string | number)[][] = [["Date (UTC)", "Sent asset", "Sent amount", "Received asset", "Received amount", "Value (USD)", `Value (${cur})`, "Transaction"]];
    for (const t of d.trades.filter((x) => x.at.startsWith(String(year)))) {
      rows.push([t.at.replace("T", " ").replace("Z", ""), sym(t.from.mint), t.from.amount ?? "", sym(t.to.mint), t.to.amount ?? "", t.usd == null ? "" : t.usd.toFixed(2), t.usd == null ? "" : (t.usd * report.rateOn(t.at)).toFixed(2), t.tx]);
    }
    download(`zolvy-trades-${year}-${cur}.csv`, toCsv(rows));
  }

  return (
    <div className="space-y-6">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (isAddress(typed.trim())) setAddress(typed.trim());
        }}
      >
        <label className="sr-only" htmlFor="tax-address">Wallet address</label>
        <input ref={field} id="tax-address" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={hint} spellCheck={false} autoComplete="off" className="min-h-12 min-w-0 flex-[1_1_320px] rounded-full border border-line bg-card px-4 font-mono text-base outline-none focus-visible:border-brand-text" />
        <button type="submit" disabled={!isAddress(typed.trim())} className="press min-h-12 shrink-0 rounded-full bg-brand px-5 font-semibold text-white disabled:opacity-50">Show the report</button>
      </form>
      <div className="flex flex-wrap items-center gap-3">
        {entries.map((e) => (
          <button key={e.id} type="button" onClick={() => setAddress(e.address)} aria-pressed={address === e.address} className={`press min-h-10 rounded-full px-4 text-sm font-semibold ${address === e.address ? "bg-brand text-white" : "bg-raised"}`}>
            {e.name}
          </button>
        ))}
        <label className="flex items-center gap-2 text-sm font-semibold">
          Tax year
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="min-h-11 rounded-full border border-line bg-card px-3 text-base">
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <MoneySelect cur={cur} onChange={setCur} />
        <div role="radiogroup" aria-label="Cost method" className="flex rounded-full bg-raised p-1">
          {([["fifo", "First in, first out"], ["average", "Average cost"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={method === k} onClick={() => setMethod(k)} className={`press min-h-9 rounded-full px-3 text-sm font-semibold ${method === k ? "bg-card shadow-sm" : "text-muted"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {!address ? (
        <div className="rounded-card bg-card p-5">
          <p className="font-semibold">Pick a wallet to work out its gains.</p>
          <p className="mt-1 text-sm text-muted">Paste any address above, or <Link href="/profile" className="font-semibold text-brand-text underline underline-offset-2">connect a wallet</Link>.</p>
        </div>
      ) : !d || !report ? (
        load.failed && load.final ? (
          <p className="rounded-card bg-card p-5 font-semibold text-down">{load.message}</p>
        ) : (
          <div className="space-y-3" aria-label="Loading the trade history">
            <div className="skeleton h-28 rounded-card" />
            <div className="skeleton h-72 rounded-card" />
            <p className="text-sm text-muted">Reading two years of swaps, 30 days at a time. A busy wallet takes a few seconds.</p>
            {load.failed >= 2 && <StillTrying retry={load.retry}>The trade history is slow to arrive. Still trying.</StillTrying>}
          </div>
        )
      ) : (
        <>
          <section aria-labelledby="tax-sum" className="rounded-card bg-card p-5">
            <h2 id="tax-sum" className="text-lg font-bold">{year} for {shortAddress(d.address)}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                ["Sales", String(report.sum.sales), "swaps out of a token"],
                ["Proceeds", m(report.sum.proceeds), "with a known buy"],
                ["Cost", m(report.sum.cost), method === "fifo" ? "first in, first out" : "average cost"],
                ["Gain or loss", m(report.sum.gain), report.sum.longGain ? `${m(report.sum.longGain)} held over a year` : "all held under a year"],
              ].map(([k, v, note], i) => (
                <div key={k} className="rounded-[14px] bg-raised p-3">
                  <dt className="text-sm text-muted">{k}</dt>
                  <dd className={`mt-0.5 text-lg font-bold whitespace-nowrap tabular-nums sm:text-xl ${i === 3 ? (report.sum.gain > 0 ? "text-up" : report.sum.gain < 0 ? "text-down" : "") : ""}`}>{v}</dd>
                  <dd className="text-[13px] text-muted">{note}</dd>
                </div>
              ))}
            </dl>
            {report.sum.unmatchedSales > 0 && (
              <p className="mt-3 text-sm text-caution">
                {report.sum.unmatchedSales} sale{report.sum.unmatchedSales === 1 ? "" : "s"} ({m(report.sum.unmatchedProceeds)}) had no earlier buy in this history: the tokens came in from another wallet, an exchange or an airdrop. Their cost is left out; add it yourself.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={BTN} onClick={gainsCsv} disabled={report.inYear.length === 0}>
                <Download aria-hidden="true" className="size-4" /> Download gains (CSV)
              </button>
              <button type="button" className={BTN} onClick={tradesCsv}>
                <FileSpreadsheet aria-hidden="true" className="size-4" /> Download every swap (CSV)
              </button>
            </div>
          </section>

          <section aria-labelledby="tax-rows" className="rounded-card bg-card p-5">
            <h2 id="tax-rows" className="text-lg font-bold">Every sale in {year}</h2>
            {report.inYear.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No sales in {year}. Swaps between stablecoins and buys are not sales.</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm tabular-nums">
                  <thead className="text-left text-muted">
                    <tr className="border-b border-line">
                      <th className="py-2 pr-3 font-semibold">Date</th>
                      <th className="py-2 pr-3 font-semibold">Sold</th>
                      <th className="py-2 pr-3 text-right font-semibold">Proceeds</th>
                      <th className="hidden py-2 pr-3 text-right font-semibold sm:table-cell">Cost</th>
                      <th className="py-2 pr-3 text-right font-semibold">Gain</th>
                      <th className="hidden py-2 text-right font-semibold md:table-cell">Held</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...report.inYear].reverse().slice(0, 300).map((x) => (
                      <tr key={x.id} className="border-b border-line last:border-b-0">
                        <td className="py-2 pr-3 whitespace-nowrap">
                          <a href={`https://solscan.io/tx/${x.tx}`} target="_blank" rel="noopener" className="underline-offset-2 hover:underline">
                            {new Date(x.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </a>
                        </td>
                        <td className="py-2 pr-3">
                          <span className="font-semibold">{sym(x.mint)}</span> <span className="text-muted">{amt(x.amount)}</span>
                        </td>
                        <td className="py-2 pr-3 text-right">{m(x.proceeds)}</td>
                        <td className="hidden py-2 pr-3 text-right sm:table-cell">{x.cost == null ? <span className="text-caution">No buy found</span> : m(x.cost)}</td>
                        <td className={`py-2 pr-3 text-right font-semibold ${x.gain == null ? "text-muted" : x.gain > 0 ? "text-up" : x.gain < 0 ? "text-down" : ""}`}>{x.gain == null ? "Not known" : m(x.gain)}</td>
                        <td className="hidden py-2 text-right text-muted md:table-cell">{x.days == null ? "" : x.days < 1 ? "Under a day" : `${Math.round(x.days)} days`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {report.inYear.length > 300 && <p className="mt-2 text-sm text-muted">Showing the latest 300 of {report.inYear.length}. The CSV has them all.</p>}
              </div>
            )}
          </section>

          <section className="rounded-card bg-card p-5 text-sm text-muted" aria-label="How this is worked out">
            <p>
              Each swap is a sale of what left the wallet and a buy of what arrived, valued at the swap&apos;s dollar price at that moment (CoinGecko onchain data) and turned into {cur} at that day&apos;s rate. Stablecoins (USDC, USDT, PYUSD, USDS) count as cash. History is read from January {year - 1}, so tokens bought last year have a cost.
              {d.capped ? " This wallet trades so much that some 30 day stretches were cut at 600 swaps, so a few trades may be missing." : ""}
              {report.unpriced ? ` ${report.unpriced} swap${report.unpriced === 1 ? " has" : "s have"} no dollar value and ${report.unpriced === 1 ? "is" : "are"} left out.` : ""}
            </p>
            <p className="mt-2">Transfers, staking rewards and airdrops are not swaps and are not counted. This is a starting point for your return, not tax advice: rules differ by country (the UK and Canada, for example, pool costs, which is closest to Average cost). <PoweredBy /></p>
          </section>
        </>
      )}
    </div>
  );
}
