import type { Metadata } from "next";
import { CopyDesk } from "@/components/copy";
import { Suspense } from "react";
import { PulseBoard } from "@/components/pulse-board";
import { SmartCard } from "@/components/smart-card";
import { StickySide } from "@/components/sticky-side";
import { WatchlistView } from "@/components/watchlist";

export const metadata: Metadata = { title: "Monitor", description: "Your watchlist, the traders you follow and the trending board on one screen, updating on their own." };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Monitor</h1>
      <p className="mt-1 mb-4 max-w-[70ch] text-muted">Everything you are tracking on one screen. Leave it open and it keeps itself current.</p>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start">
        <section aria-label="Trending board" className="min-w-0">
          <PulseBoard initial="trending" limit={16} />
        </section>
        <StickySide from="xl" top={76} className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="mon-watch">
            <h2 id="mon-watch" className="mb-2 font-semibold">Watchlist</h2>
            <WatchlistView />
          </section>
          <section aria-labelledby="mon-copy">
            <h2 id="mon-copy" className="mb-2 font-semibold">Traders you follow</h2>
            <CopyDesk compact />
          </section>
          <Suspense fallback={<div className="skeleton h-72 w-full rounded-[14px]" aria-label="Loading smart money" />}>
            <SmartCard rows={6} />
          </Suspense>
        </StickySide>
      </div>
    </main>
  );
}
