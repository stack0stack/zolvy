import { connection } from "next/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CopyDesk } from "@/components/copy";
import { Toc } from "@/components/toc";
import { getSmartMoney } from "@/lib/traders";

export const metadata: Metadata = { title: "Copy trade", description: "Follow up to 10 wallets: hot traders, a friend, or your own second wallet. You see every token buy and sell they make, what they have in common, and how far the price has moved since. Copy opens the same swap for you to check and sign yourself." };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Copy trade</h1>
      <p className="mt-1 mb-4 max-w-[76ch] text-muted">Follow up to 10 wallets: hot traders, a friend, or your own second wallet. You see every token buy and sell they make, with how far the price has moved since. Copy opens the same swap for you to check and sign yourself.</p>
      <Toc items={[{ id: "following", label: "Following" }, { id: "common", label: "In common" }, { id: "feed", label: "Their trades" }, { id: "suggested", label: "Active right now" }, { id: "copies", label: "Your copies" }]} />
      <Suspense fallback={<CopyDesk />}>
        <Desk />
      </Suspense>
    </main>
  );
}

/** The desk with a sample feed for someone who follows nobody yet: the latest trades of the Smart money wallets. */
async function Desk() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const smart = await getSmartMoney().catch(() => null);
  if (!smart) return <CopyDesk />;
  return <CopyDesk sample={{ trades: smart.feed.slice(0, 40), labels: Object.fromEntries(smart.watched.filter((w) => w.name).map((w) => [w.wallet, w.name as string])) }} />;
}
