import type { Metadata } from "next";
import { CompareTool } from "@/components/tools";

export const metadata: Metadata = { title: "Compare two Solana tokens", description: "Put two Solana tokens side by side: price, market cap, pool money, holders, age and check result." };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Compare</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">Pick two Solana tokens or spot coins and see them side by side on the numbers that matter before you buy. Matches list as you type.</p>
      <CompareTool />
    </main>
  );
}
