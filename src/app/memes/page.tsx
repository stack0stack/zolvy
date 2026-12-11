import type { Metadata } from "next";
import { Suspense } from "react";
import { CoinTable, type CoinTab } from "@/components/coin-table";
import { FavoritesStrip } from "@/components/watchlist";
import { PulseBoard } from "@/components/pulse-board";
import { Toc } from "@/components/toc";
import { getCoins, movers, type CoinRow } from "@/lib/markets";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Memecoins: Solana memes, pump.fun, AI memes, gainers and new pairs",
  description: "The memecoin market in US dollars: biggest memecoins, Solana memes, pump.fun coins, AI memes, gainers, losers and brand new pairs as they appear.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Memecoins</h1>
      <p className="mt-1 max-w-[72ch] text-muted">Coins that run on attention. They can rise fast and go to zero just as fast, so check each one before you buy.</p>
      <Toc items={[{ id: "listed", label: "Listed memecoins" }, { id: "fresh", label: "Brand new pairs" }]} />
      <FavoritesStrip />
      <section id="listed" aria-label="Listed memecoins">
        <Suspense fallback={<div className="skeleton h-[560px] w-full rounded-[14px]" aria-label="Loading memecoins" />}>
          <Lists />
        </Suspense>
      </section>
      <section id="fresh" aria-labelledby="fresh-title" className="mt-8">
        <h2 id="fresh-title" className="mb-2 font-display text-xl font-bold tracking-tight">Brand new pairs on Solana</h2>
        <PulseBoard initial="new" limit={12} />
      </section>
      <p className="mt-3 text-sm text-muted"><PoweredBy /></p>
    </main>
  );
}

const none = (): CoinRow[] => [];

async function Lists() {
  const [all, solana, pump, ai] = await Promise.all([
    getCoins("meme-token", "market_cap_desc", 100).catch(none),
    getCoins("solana-meme-coins", "market_cap_desc", 100).catch(none),
    getCoins("pump-fun", "market_cap_desc", 50).catch(none),
    getCoins("ai-meme-coins", "market_cap_desc", 50).catch(none),
  ]);
  const pool = [...new Map([...all, ...solana].map((r) => [r.id, r])).values()];
  const tabs: CoinTab[] = [
    { id: "solana", label: "Solana memes", note: "The biggest memecoins on Solana. You can check and swap these inside Zolvy.", rows: solana, more: { category: "solana-meme-coins", order: "market_cap_desc" } },
    { id: "all", label: "All memecoins", note: "Every memecoin on any chain, biggest first. More loads the next 100.", rows: all, more: { category: "meme-token", order: "market_cap_desc" } },
    { id: "hot", label: "Hot", note: "Most traded memecoins in the last 24 hours.", rows: [...pool].sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0)).slice(0, 40) },
    { id: "gainers", label: "Gainers", note: "Biggest 24 hour rises among memecoins trading over $50k a day.", rows: movers(pool, "up") },
    { id: "losers", label: "Losers", note: "Biggest 24 hour falls among memecoins trading over $50k a day.", rows: movers(pool, "down") },
    { id: "pump", label: "Pump.fun", note: "Coins that started on pump.fun, biggest first.", rows: pump },
    { id: "ai", label: "AI memes", note: "Memecoins with an AI theme, biggest first.", rows: ai },
  ];
  if (tabs.every((t) => t.rows.length === 0)) return <DidNotLoad className="rounded-card bg-card p-5">Memecoin data did not load.</DidNotLoad>;
  return <CoinTable tabs={tabs} />;
}
