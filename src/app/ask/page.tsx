import type { Metadata } from "next";
import { Suspense } from "react";
import { Ask } from "@/components/ask";

export const metadata: Metadata = {
  title: "Ask Zolvy",
  description: "Ask about any Solana token, your wallet or the market in your own words, and get a plain answer built from Zolvy's checks and CoinGecko data.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[860px] flex-1 px-4 pt-4 pb-6 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Ask Zolvy</h1>
      <p className="mt-1 mb-4 max-w-[64ch] text-muted">Ask about any Solana token, your wallet or the market, in your own words. The answer uses the same checks as the rest of Zolvy and shows each step it takes.</p>
      <Suspense fallback={<div className="skeleton h-48 w-full rounded-[14px]" aria-label="Loading" />}>
        <Ask />
      </Suspense>
    </main>
  );
}
