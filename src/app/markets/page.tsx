import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CoinTable, type CoinTab } from "@/components/coin-table";
import { FavoritesStrip } from "@/components/watchlist";
import { getCoins, getNewListings, getTrendingSearches, movers, type CoinRow } from "@/lib/markets";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Spot coins: top 100, hot, gainers, losers and new listings",
  description: "The spot crypto market in US dollars: top 100 coins by market cap, most traded, biggest gainers and losers, Solana coins, trending searches and new listings.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Spot coins</h1>
      <p className="mt-1 mb-3 max-w-[72ch] text-muted">
        The established coins, priced in US dollars. Tap a column to sort. Looking for the wild side? See{" "}
        <Link href="/memes" className="font-semibold text-brand-text underline underline-offset-2">Memecoins</Link>.
      </p>
      <FavoritesStrip />
      <Suspense fallback={<div className="skeleton h-[640px] w-full rounded-[14px]" aria-label="Loading coins" />}>
        <Lists />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Refreshes about every 30 seconds.</p>
    </main>
  );
}

const none = (): CoinRow[] => [];

async function Lists() {
  const [top, hot, solana, searched, fresh] = await Promise.all([
    getCoins(null, "market_cap_desc", 100).catch(none),
    getCoins(null, "volume_desc", 50).catch(none),
    getCoins("solana-ecosystem", "market_cap_desc", 100).catch(none),
    getTrendingSearches().catch(none),
    getNewListings().catch(none),
  ]);
  const tabs: CoinTab[] = [
    { id: "top", label: "All coins", note: "Every coin, biggest first. More loads the next 100.", rows: top, more: { category: null, order: "market_cap_desc" } },
    { id: "hot", label: "Hot", note: "The 50 most traded coins in the last 24 hours.", rows: hot },
    { id: "gainers", label: "Gainers", note: "Biggest 24 hour rises among the top 100.", rows: movers(top, "up") },
    { id: "losers", label: "Losers", note: "Biggest 24 hour falls among the top 100.", rows: movers(top, "down") },
    { id: "solana", label: "Solana", note: "The biggest coins that live on Solana. You can check and swap these inside Zolvy.", rows: solana, more: { category: "solana-ecosystem", order: "market_cap_desc" } },
    { id: "searched", label: "Most searched", note: "What people looked up most on CoinGecko in the last 24 hours.", rows: searched },
    { id: "new", label: "New listings", note: "Coins added to CoinGecko most recently, most traded first.", rows: fresh },
  ];
  if (tabs.every((t) => t.rows.length === 0)) return <DidNotLoad className="rounded-card bg-card p-5">Market data did not load.</DidNotLoad>;
  return <CoinTable tabs={tabs} />;
}
