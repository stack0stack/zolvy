import { connection } from "next/server";
import { Flame, Radar } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Ring } from "@/components/charts";
import { Mark } from "@/components/risk";
import { RadarView } from "@/components/tools";
import { WatchButton } from "@/components/watchlist";
import { direction, percent, usd, usdCompact } from "@/lib/format";
import { getTrendingChecks } from "@/lib/samples";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = { title: "Risk radar for your watchlist", description: "Zolvy re-checks every token on your watchlist and lists the ones that need a second look. Below it, the same check on the tokens trading most right now." };

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const VERDICT = { clear: "text-up", slow: "text-caution", walk: "text-down" } as const;

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Risk radar</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">Every token on your watchlist, checked again right now. The ones with problems come first.</p>
      <div className="flex flex-col gap-6">
        <section aria-labelledby="mine-title" className="min-w-0">
          <h2 id="mine-title" className="mb-2 flex items-center gap-2 font-semibold">
            <Radar aria-hidden="true" className="size-[18px] text-brand-text" />
            Your watchlist
          </h2>
          <RadarView />
        </section>
        <section aria-labelledby="trend-title" className="min-w-0">
          <h2 id="trend-title" className="mb-2 flex items-center gap-2 font-semibold">
            <Flame aria-hidden="true" className="size-[18px] text-caution" />
            The same check on what is trending
          </h2>
          <Suspense fallback={<div className="skeleton h-[560px] w-full rounded-[14px]" aria-label="Checking trending tokens" />}>
            <Trending />
          </Suspense>
        </section>
      </div>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Checks describe what was found. They are not advice.</p>
    </main>
  );
}

async function Trending() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const rows = await getTrendingChecks().catch(() => null);
  if (!rows) return <DidNotLoad className="rounded-card bg-card p-5">The checks did not run.</DidNotLoad>;
  if (rows.length === 0) return <p className="rounded-card bg-card p-5 text-muted">No trending token to check right now.</p>;
  return (
    <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {rows.map((r, i) => (
        <li key={r.address} className="anim-in rounded-card bg-card p-4" style={{ "--i": i } as React.CSSProperties}>
          <div className="flex items-center gap-3">
            <Ring value={r.verdict.score} label="Risk score" size={52} tone={r.verdict.band === "Low" ? "var(--up)" : r.verdict.band === "Moderate" ? "var(--caution)" : "var(--down)"} />
            <Link href={`/t/${r.address}`} className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="truncate font-semibold">{r.symbol}</span>
                <span className={`shrink-0 text-sm font-bold ${VERDICT[r.verdict.level]}`}>{r.verdict.label}</span>
              </span>
              <span className="block truncate text-[13px] text-muted">
                {usd(r.price)} <span className={TONE[direction(r.change24h)]}>{percent(r.change24h)}</span>, pools {usdCompact(r.liquidity)}
              </span>
            </Link>
            <WatchButton token={{ address: r.address, symbol: r.symbol, name: r.name, image: r.image }} />
          </div>
          {r.flagged.length > 0 && (
            <ul className="mt-2 space-y-1 border-t border-line pt-2 text-sm">
              {r.flagged.map((c) => (
                <li key={c.id} className="flex gap-2">
                  <span aria-hidden="true" className={`font-bold ${c.status === "bad" ? "text-down" : "text-caution"}`}><Mark status={c.status} /></span>
                  <span className="text-muted">
                    <span className="font-semibold text-text">{c.title}.</span> {c.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
