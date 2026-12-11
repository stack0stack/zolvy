import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Reveal } from "@/components/reveal";
import { usdCompact } from "@/lib/format";
import { getTreasury } from "@/lib/markets";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Company treasuries: who holds Bitcoin, Ethereum and Solana",
  description: "Listed companies that hold Bitcoin, Ethereum or Solana on their balance sheet: how much, what it is worth now, what they paid, and their share of the supply.",
};

const COINS = [
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum" },
  { id: "solana", symbol: "SOL", name: "Solana" },
] as const;
const amount = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Company treasuries</h1>
      <p className="mt-1 mb-4 max-w-[76ch] text-muted">Companies listed on a stock exchange that keep a coin on their balance sheet. When one buys or sells in size, the price can move, so it helps to know who holds how much.</p>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:items-start">
        {COINS.map((c) => (
          <section key={c.id} aria-labelledby={`tr-${c.id}`} className="min-w-0 rounded-card bg-card px-5 py-4">
            <h2 id={`tr-${c.id}`} className="flex items-center gap-2 font-semibold">
              <Building2 aria-hidden="true" className="size-[18px] text-muted" />
              {c.name}
              <Link href={`/c/${c.id}`} className="ml-auto text-sm font-semibold text-brand-text underline underline-offset-2">Open {c.symbol}</Link>
            </h2>
            <Suspense fallback={<div className="skeleton mt-3 h-[520px] w-full" aria-label={`Loading ${c.name} holders`} />}>
              <Holders coin={c.id} symbol={c.symbol} />
            </Suspense>
          </section>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Holdings come from company filings. Filings arrive late, so a holding can be weeks old.</p>
    </main>
  );
}

async function Holders({ coin, symbol }: { coin: (typeof COINS)[number]["id"]; symbol: string }) {
  const data = await getTreasury(coin).catch(() => null);
  if (!data) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  if (data.companies.length === 0) return <p className="py-4 text-muted">No listed company is on record as holding {symbol}.</p>;
  const supply = data.companies.reduce((sum, c) => sum + (c.supplyPct ?? 0), 0);
  const peak = Math.max(1, data.companies[0]?.holdings ?? 1);
  return (
    <>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-xl bg-raised px-1 py-2">
          <dt className="text-[12px] text-muted">Companies</dt>
          <dd className="font-semibold">{data.companies.length}</dd>
        </div>
        <div className="rounded-xl bg-raised px-1 py-2">
          <dt className="text-[12px] text-muted">Worth now</dt>
          <dd className="font-semibold">{usdCompact(data.totalValueUsd)}</dd>
        </div>
        <div className="rounded-xl bg-raised px-1 py-2">
          <dt className="text-[12px] text-muted">Of the supply</dt>
          <dd className="font-semibold">{supply.toFixed(2)}%</dd>
        </div>
      </dl>
      <Reveal first={10} step={15} className="mt-2">
        {data.companies.map((c, i) => {
          const gain = c.paidUsd && c.valueUsd ? ((c.valueUsd - c.paidUsd) / c.paidUsd) * 100 : null;
          return (
            <li key={`${c.name}-${i}`} className="anim-in border-b border-line py-2.5 last:border-b-0" style={{ "--i": i % 15 } as React.CSSProperties}>
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">
                  <span className="mr-1.5 text-sm text-muted tabular-nums">{i + 1}</span>
                  <span className="font-semibold">{c.name}</span>
                  {c.symbol && <span className="ml-1.5 text-[12px] text-muted">{c.symbol}</span>}
                </span>
                <span className="shrink-0 font-semibold whitespace-nowrap">
                  {amount(c.holdings)} {symbol}
                </span>
              </span>
              <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-raised">
                <i className="grow-x block h-full rounded-full bg-brand" style={{ width: `${Math.max(1.5, (c.holdings / peak) * 100)}%` }} />
              </span>
              <span className="mt-1 flex justify-between gap-3 text-[12px] text-muted">
                <span>
                  {usdCompact(c.valueUsd)} now{c.supplyPct != null ? ` · ${c.supplyPct.toFixed(c.supplyPct < 0.1 ? 3 : 2)}% of supply` : ""}
                </span>
                {gain != null && <span className={gain >= 0 ? "text-up" : "text-down"}>{gain >= 0 ? "+" : "−"}{Math.abs(gain).toFixed(0)}% on what it paid</span>}
              </span>
            </li>
          );
        })}
      </Reveal>
    </>
  );
}
