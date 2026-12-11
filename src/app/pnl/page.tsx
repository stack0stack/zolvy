import { connection } from "next/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PnlCalendar } from "@/components/pnl-calendar";
import { WalletAvatar } from "@/components/wallet-avatar";
import { shortAddress, usdCompact } from "@/lib/format";
import { getWorthCopying } from "@/lib/traders";
import { Toc } from "@/components/toc";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "PnL calendar for all your wallets",
  description: "Realised profit day by day across every wallet you add, as a month calendar you can share.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">PnL calendar</h1>
      <p className="mt-1 max-w-[72ch] text-muted">What your trading made or lost each day, added up across all your wallets. Green days made money, red days lost it.</p>
      <Toc items={[{ id: "calendar", label: "Calendar" }, { id: "month", label: "Month summary" }, { id: "wallets", label: "Wallets counted" }]} />
      <Suspense fallback={<div className="skeleton h-[520px] w-full rounded-[14px]" aria-label="Loading calendar" />}>
        <PnlCalendar />
      </Suspense>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="read-title" className="rounded-card bg-card p-5">
          <h2 id="read-title" className="font-semibold">How to read the squares</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            <li className="flex items-center gap-3">
              <i aria-hidden="true" className="block size-9 shrink-0 rounded-lg" style={{ background: "rgb(61 203 138 / 0.45)" }} />
              <span>A green day ended with a realised profit. A deeper green means a bigger one.</span>
            </li>
            <li className="flex items-center gap-3">
              <i aria-hidden="true" className="block size-9 shrink-0 rounded-lg" style={{ background: "rgb(240 97 109 / 0.45)" }} />
              <span>A red day ended with a realised loss.</span>
            </li>
            <li className="flex items-center gap-3">
              <i aria-hidden="true" className="block size-9 shrink-0 rounded-lg bg-raised" />
              <span>A plain day had no token trades.</span>
            </li>
            <li className="flex items-center gap-3">
              <i aria-hidden="true" className="block size-9 shrink-0 rounded-lg bg-raised outline outline-2 outline-brand-text" />
              <span>The outlined square is today, in UTC.</span>
            </li>
          </ul>
          <p className="mt-3 text-sm text-muted">Realised means sold. A token you still hold does not count until you sell it, however far it has moved.</p>
        </section>
        <section aria-labelledby="others-title" className="rounded-card bg-card px-5 py-4">
          <h2 id="others-title" className="font-semibold">Open a top trader&apos;s calendar</h2>
          <p className="text-sm text-muted">Wallets from Top traders that pass the copy tests. See their good and bad days before you follow.</p>
          <Suspense fallback={<div className="skeleton mt-3 h-56 w-full" aria-label="Loading wallets" />}>
            <Others />
          </Suspense>
        </section>
      </div>
      <p className="mt-3 text-sm text-muted"><PoweredBy /></p>
    </main>
  );
}

async function Others() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const rows = await getWorthCopying().catch(() => null);
  if (!rows) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  if (rows.length === 0) return <p className="py-4 text-muted">No wallet passes the copy tests right now.</p>;
  return (
    <ul className="mt-1">
      {rows.slice(0, 6).map((t, i) => (
        <li key={t.wallet} className="anim-in border-b border-line last:border-b-0" style={{ "--i": i } as React.CSSProperties}>
          <Link href={`/pnl?address=${t.wallet}`} className="flex min-h-12 items-center gap-3 py-1.5">
            <WalletAvatar address={t.wallet} size={32} />
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-semibold ${t.name ? "" : "font-mono text-sm"}`}>{t.name ?? shortAddress(t.wallet)}</span>
              <span className="block truncate text-[12px] text-muted">{Math.round(t.report.winRate ?? 0)}% of sold tokens won</span>
            </span>
            <span className="shrink-0 text-sm font-semibold text-up">+{usdCompact(t.report.realizedUsd)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
