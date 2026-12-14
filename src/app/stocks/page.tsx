import type { Metadata } from "next";
import { Suspense } from "react";
import { CoinTable, type CoinTab } from "@/components/coin-table";
import { getCoins, movers, type CoinRow } from "@/lib/markets";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";
import { RwaReference } from "@/components/rwa-board";
import { getRwaBoard } from "@/lib/rwa";

export const metadata: Metadata = {
  title: "Tokenized stocks and real world assets",
  description: "Tokenized shares, gold, silver and stablecoins, each priced against the real thing it follows, with how easily it trades on Solana.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Stocks and real world assets</h1>
      <p className="mt-1 mb-3 max-w-[72ch] text-muted">
        Tokens tied to something outside crypto. A tokenized share follows the price of the real share, but it is not the share itself: read what backs each one before you buy.
      </p>
      <Suspense fallback={<div className="skeleton mb-6 h-[520px] w-full rounded-[14px]" aria-label="Loading reference prices" />}>
        <Reference />
      </Suspense>
      <Suspense fallback={<div className="skeleton h-[560px] w-full rounded-[14px]" aria-label="Loading tokens" />}>
        <Lists />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /></p>
    </main>
  );
}

async function Reference() {
  const board = await getRwaBoard().catch(() => null);
  if (!board) return <DidNotLoad className="mb-6 rounded-card bg-card p-5">Reference prices did not load.</DidNotLoad>;
  return <RwaReference board={board} />;
}

const none = (): CoinRow[] => [];

async function Lists() {
  const [stocks, xstocks, rwa] = await Promise.all([
    getCoins("tokenized-stock", "market_cap_desc", 100).catch(none),
    getCoins("xstocks-ecosystem", "market_cap_desc", 100).catch(none),
    getCoins("real-world-assets-rwa", "market_cap_desc", 100).catch(none),
  ]);
  const tabs: CoinTab[] = [
    { id: "xstocks", label: "xStocks", note: "Tokenized shares issued as xStocks, which trade on Solana.", rows: xstocks },
    { id: "stocks", label: "All tokenized stocks", note: "Tokens that follow a company share, on any chain.", rows: stocks, more: { category: "tokenized-stock", order: "market_cap_desc" } },
    { id: "rwa", label: "Real world assets", note: "Treasuries, gold, credit and other assets brought onchain.", rows: rwa, more: { category: "real-world-assets-rwa", order: "market_cap_desc" } },
    { id: "gainers", label: "Gainers", note: "Biggest 24 hour rises among tokenized stocks.", rows: movers(stocks, "up") },
    { id: "losers", label: "Losers", note: "Biggest 24 hour falls among tokenized stocks.", rows: movers(stocks, "down") },
  ];
  if (tabs.every((t) => t.rows.length === 0)) return <DidNotLoad className="rounded-card bg-card p-5">Data did not load.</DidNotLoad>;
  return <CoinTable tabs={tabs} />;
}
