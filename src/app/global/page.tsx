import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Toc } from "@/components/toc";
import { getMood } from "@/lib/coingecko";
import { direction, percent, usdCompact } from "@/lib/format";
import { getCategories, getDexes, getGlobal } from "@/lib/markets";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Global crypto market stats",
  description: "Total crypto market cap, 24 hour volume, which coins hold the biggest share, market mood, the biggest categories and the exchanges on Solana.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Global stats</h1>
      <p className="mt-1 max-w-[72ch] text-muted">The whole crypto market in a few numbers.</p>
      <Toc items={[{ id: "totals", label: "Totals" }, { id: "share", label: "Market share" }, { id: "themes", label: "Biggest categories" }, { id: "dexes", label: "Solana exchanges" }]} />
      <Suspense fallback={<div className="skeleton h-[520px] w-full rounded-[14px]" aria-label="Loading stats" />}>
        <Stats />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Fear and Greed index by alternative.me.</p>
    </main>
  );
}

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;

async function Stats() {
  const [global, mood, categories, dexes] = await Promise.all([getGlobal().catch(() => null), getMood(), getCategories().catch(() => []), getDexes().catch(() => [])]);
  if (!global) return <DidNotLoad className="rounded-card bg-card p-5">Global stats did not load.</DidNotLoad>;
  return (
    <div className="flex flex-col gap-4">
      <dl id="totals" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="All coins are worth" value={usdCompact(global.marketCap)} />
        <Stat label="Change in 24 hours" value={percent(global.change24h)} tone={TONE[direction(global.change24h)]} />
        <Stat label="Traded in 24 hours" value={usdCompact(global.volume)} />
        <Stat label="Coins tracked" value={global.coins?.toLocaleString("en-US") ?? "No data"} />
        <Stat label="Market mood" value={mood ? `${mood.label}, ${mood.value} of 100` : "No data"} />
      </dl>

      <section id="share" aria-labelledby="share-title" className="rounded-card bg-card p-5">
        <h2 id="share-title" className="font-semibold">Who holds the biggest share</h2>
        <p className="text-sm text-muted">Each coin&apos;s market cap as a share of the whole market.</p>
        <ul className="mt-3 space-y-2">
          {global.dominance.map((d) => (
            <li key={d.symbol} className="flex items-center gap-3 text-sm">
              <span className="w-14 font-semibold">{d.symbol}</span>
              <span aria-hidden="true" className="h-2.5 flex-1 overflow-hidden rounded-full bg-raised">
                <i className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, d.pct)}%` }} />
              </span>
              <span className="w-14 text-right font-semibold">{d.pct.toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="themes" aria-labelledby="themes-title" className="rounded-card bg-card px-5 py-4">
        <h2 id="themes-title" className="font-semibold">Biggest categories</h2>
        <ul className="mt-1">
          {categories.slice(0, 12).map((c) => (
            <li key={c.id} className="border-b border-line last:border-b-0">
              <Link href={`/category/${c.id}`} className="flex min-h-11 items-center justify-between gap-3 text-sm">
                <span className="truncate font-semibold">{c.name}</span>
                <span className="shrink-0">
                  {usdCompact(c.marketCap)} <span className={`ml-2 ${TONE[direction(c.change24h)]}`}>{percent(c.change24h)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/categories" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">See every category</Link>
      </section>

      <section id="dexes" aria-labelledby="dexes-title" className="rounded-card bg-card p-5">
        <h2 id="dexes-title" className="font-semibold">Exchanges on Solana</h2>
        <p className="text-sm text-muted">The {dexes.length} decentralized exchanges whose pools feed Zolvy&apos;s prices, charts and checks. Open one to see its busiest pools.</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {dexes.map((dex) => (
            <li key={dex.id}>
              <Link href={`/dex/${dex.id}`} className="press flex min-h-9 items-center rounded-full bg-raised px-3 text-sm font-semibold">{dex.name}</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-card bg-card p-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`mt-0.5 font-semibold ${tone}`}>{value}</dd>
    </div>
  );
}
