import type { Metadata } from "next";
import { Suspense } from "react";
import { Heatmap, type HeatTab } from "@/components/heatmap";
import { getCoins, type CoinRow } from "@/lib/markets";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Crypto heatmap: spot coins, Solana and memecoins",
  description: "The market as coloured tiles. Size is market cap, colour is the 24 hour change, for spot coins, Solana coins and memecoins.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Heatmap</h1>
      <p className="mt-1 mb-3 max-w-[72ch] text-muted">See at a glance what is up and what is down today.</p>
      <Suspense fallback={<div className="skeleton w-full rounded-[14px]" style={{ aspectRatio: "100 / 62" }} aria-label="Loading heatmap" />}>
        <Maps />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /></p>
    </main>
  );
}

async function Maps() {
  const none = (): CoinRow[] => [];
  const [spot, solana, memes] = await Promise.all([
    getCoins(null, "market_cap_desc", 100).catch(none),
    getCoins("solana-ecosystem", "market_cap_desc", 100).catch(none),
    getCoins("solana-meme-coins", "market_cap_desc", 100).catch(none),
  ]);
  const stable = (r: CoinRow) => r.price != null && Math.abs(r.price - 1) < 0.02 && Math.abs(r.h24 ?? 0) < 0.5;
  const tabs: HeatTab[] = [
    { id: "spot", label: "Spot coins", rows: spot.filter((r) => !stable(r)) },
    { id: "solana", label: "Solana", rows: solana.filter((r) => !stable(r)) },
    { id: "memes", label: "Memecoins", rows: memes },
  ];
  return <Heatmap tabs={tabs} />;
}
