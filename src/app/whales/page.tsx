import { connection } from "next/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { TradeList } from "@/components/copy";
import { getWhaleTrades } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Whale trades on Solana right now",
  description: "The biggest single buys and sells in the most active Solana pools, with the wallet behind each one.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[860px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Whale trades</h1>
      <p className="mt-1 mb-3 max-w-[72ch] text-muted">
        Single trades of $1,000 or more in the six busiest Solana pools, biggest first. Open the wallet, follow it, or copy the trade after you check the token.
      </p>
      <section className="rounded-card bg-card px-5 py-3">
        <Suspense fallback={<div className="skeleton my-2 h-96 w-full" aria-label="Loading trades" />}>
          <Whales />
        </Suspense>
      </section>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Refreshes about every 30 seconds. A big trade is a fact, not a signal.</p>
    </main>
  );
}

async function Whales() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const trades = await getWhaleTrades().catch(() => null);
  if (!trades) return <DidNotLoad className="py-4">Trades did not load.</DidNotLoad>;
  if (trades.length === 0) return <p className="py-4 text-muted">No trade above $1,000 in the busiest pools right now.</p>;
  return <TradeList trades={trades} showWallet follow filters />;
}
