import { Flame } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { WatchButton, WatchlistView } from "@/components/watchlist";
import { exitLevel } from "@/lib/exit";
import { direction, percent, usd } from "@/lib/format";
import { getPulse } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Watchlist",
  description: "The Solana tokens you are watching, with live prices in US dollars, and the tokens trading most right now to add with one tap.",
};

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="mb-3 font-display text-2xl font-bold tracking-tight">Watchlist</h1>
      <div className="flex flex-col gap-5">
        <div className="min-w-0">
          <WatchlistView />
          <p className="mt-3 text-sm text-muted"><PoweredBy /> Updates every 30 seconds. Your list is saved on this device.</p>
        </div>
        <section aria-labelledby="popular-title" className="rounded-card bg-card px-5 py-4">
          <h2 id="popular-title" className="flex items-center gap-2 font-semibold">
            <Flame aria-hidden="true" className="size-[18px] text-caution" />
            Trading most right now
          </h2>
          <p className="text-sm text-muted">Tap Watch to add one. Watching is free and signs nothing.</p>
          <Suspense fallback={<div className="skeleton mt-3 h-[480px] w-full" aria-label="Loading tokens" />}>
            <Popular />
          </Suspense>
        </section>
      </div>
    </main>
  );
}

async function Popular() {
  const rows = await getPulse("trending").catch(() => null);
  if (!rows) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  return (
    <ul className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
      {rows.slice(0, 12).map((r, i) => (
        <li key={r.address} className="anim-in flex items-center gap-3 rounded-xl bg-raised px-3 py-2" style={{ "--i": i } as React.CSSProperties}>
          <Link href={`/t/${r.address}`} className="flex min-w-0 flex-1 items-center gap-3">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-sm font-semibold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.image ? <img src={r.image} alt="" width={36} height={36} loading="lazy" className="size-9 object-cover" /> : r.symbol.slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{r.symbol}</span>
              {/* How easy it is to sell again comes first: it is the part a newcomer needs, and the line may wrap rather than be cut. */}
              <span className="block text-[12px] text-muted">
                {exitLevel(r.liquidity)?.label ?? "No pool data"}, {usd(r.price)} <span className={`whitespace-nowrap ${TONE[direction(r.h24)]}`}>{percent(r.h24)} in 24h</span>
              </span>
            </span>
          </Link>
          <WatchButton token={{ address: r.address, symbol: r.symbol, name: r.name, image: r.image }} />
        </li>
      ))}
    </ul>
  );
}
