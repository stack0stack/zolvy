import { connection } from "next/server";
import { CalendarDays, Coins, Gauge, ListOrdered, Trophy, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { XrayForm } from "@/components/tools";
import { WalletAvatar } from "@/components/wallet-avatar";
import { shortAddress, usdCompact } from "@/lib/format";
import { getMemeTraders } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = { title: "Wallet X-ray", description: "Look inside any Solana wallet: holdings, realised and open profit, a PnL calendar, how it trades, and its latest trades. Nothing is connected or signed." };

const SHOWN = [
  { icon: Wallet, title: "What it holds", text: "Every token with its value, and how much sits in tokens that are hard to sell." },
  { icon: CalendarDays, title: "PnL calendar", text: "Realised profit day by day, as a month you can page through." },
  { icon: Gauge, title: "How it trades", text: "Usual buy size, how long it holds, and the hours it is active." },
  { icon: Coins, title: "Token by token", text: "What it bought, sold, made and still has open on each token." },
  { icon: ListOrdered, title: "Latest trades", text: "Each with how far the price has moved since, and a Copy button." },
];

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Wallet X-ray</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">Paste any Solana address to see what it holds and how its trades went. Good for checking a trader before you follow, or your own second wallet.</p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <XrayForm />
          <section aria-labelledby="shown-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="shown-title" className="font-semibold">What the X-ray shows</h2>
            <ul className="mt-2 grid gap-2">
              {SHOWN.map((s, i) => (
                <li key={s.title} className="anim-in flex gap-3 rounded-xl bg-raised p-3" style={{ "--i": i } as React.CSSProperties}>
                  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-card">
                    <s.icon className="size-[18px] text-brand-text" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{s.title}</span>
                    <span className="block text-sm text-muted">{s.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section aria-labelledby="try-title" className="min-w-0 rounded-card bg-card px-5 py-4">
          <h2 id="try-title" className="flex items-center gap-2 font-semibold">
            <Trophy aria-hidden="true" className="size-[18px] text-caution" />
            Or open one of today&apos;s top wallets
          </h2>
          <p className="text-sm text-muted">The wallets with the most realised profit on the memecoins trading most right now, bots left out.</p>
          <Suspense fallback={<div className="skeleton mt-3 h-[560px] w-full" aria-label="Loading wallets" />}>
            <Top />
          </Suspense>
        </section>
      </div>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Looking inside a wallet reads public data. It does not connect or sign anything.</p>
    </main>
  );
}

async function Top() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const board = await getMemeTraders().catch(() => null);
  if (!board) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  const rows = [...board.named.filter((t) => t.realizedUsd > 0), ...board.hand].filter((t, i, all) => all.findIndex((x) => x.wallet === t.wallet) === i).slice(0, 10);
  if (rows.length === 0) return <p className="py-4 text-muted">No wallet to suggest right now. Paste an address on the left.</p>;
  return (
    <>
      <ul className="mt-1">
        {rows.map((t, i) => (
          <li key={t.wallet} className="anim-in border-b border-line last:border-b-0" style={{ "--i": i } as React.CSSProperties}>
            <Link href={`/w/${t.wallet}`} className="flex min-h-14 items-center gap-3 py-2">
              <WalletAvatar address={t.wallet} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate font-semibold ${t.name ? "" : "font-mono text-[15px]"}`}>{t.name ?? shortAddress(t.wallet)}</span>
                <span className="block truncate text-[13px] text-muted">
                  {t.trades.toLocaleString("en-US")} trades · {t.tokens.map((k) => k.symbol).slice(0, 3).join(", ")}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-up">+{usdCompact(t.realizedUsd)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/traders" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">
        See all top traders
      </Link>
    </>
  );
}
