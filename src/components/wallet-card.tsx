"use client";

import Link from "next/link";
import { shortAddress, usd } from "@/lib/format";
import { useWallet } from "./wallet-provider";
import { StillTrying, useLoad } from "./use-load";
import { useLocalMoney } from "./local-money";

/** Home screen summary of the active wallet. Managing wallets happens on the Wallet page. */
export function WalletCard({ heading: Heading = "h1" }: { heading?: "h1" | "h2" }) {
  const { ready, active } = useWallet();
  const money = useLocalMoney();
  const address = active?.address;
  // Read again every minute, so the number on Home follows the wallet.
  const load = useLoad<{ total: number }>(address ? `/api/portfolio?address=${address}` : null, 60_000);

  if (!ready) {
    return (
      <div aria-label="Loading wallet" className="rounded-card bg-card p-5">
        <div className="skeleton h-6 w-2/3" />
        <div className="skeleton mt-3 h-10 w-40" />
      </div>
    );
  }

  if (!active) {
    return (
      <section aria-labelledby="wallet-title" className="rounded-card bg-card p-5">
        <Heading id="wallet-title" className="font-display text-[22px] leading-tight font-bold tracking-tight">
          Your Solana wallet, in dollars
        </Heading>
        <p className="mt-2 text-muted">Connect the wallet you already use, or make a new one here. Your keys stay on your device.</p>
        <Link href="/profile" className="press mt-5 flex min-h-12 w-full items-center justify-center rounded-full bg-brand px-6 font-semibold text-white">
          Add a wallet
        </Link>
      </section>
    );
  }

  const loaded = load.data ? { value: load.data.total } : null;
  return (
    <section aria-labelledby="wallet-title" className="rounded-card bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <Heading id="wallet-title" className="truncate text-sm font-medium text-muted">
          {active.name}
        </Heading>
        <span className="font-mono text-[13px] text-muted">{shortAddress(active.address)}</span>
      </div>
      {loaded ? (
        <>
          <p className="mt-2 font-display text-[40px] leading-none font-bold tracking-tight tabular-nums">{money.cur !== "USD" && money.ready ? money.fmt(loaded.value) : usd(loaded.value)}</p>
          {money.cur !== "USD" && money.ready && <p className="mt-1 text-sm text-muted tabular-nums">{usd(loaded.value)} at CoinGecko&apos;s rate</p>}
        </>
      ) : (
        <div className="skeleton mt-2 h-10 w-44" aria-label="Loading balance" />
      )}
      {!loaded && load.failed >= 2 && <StillTrying retry={load.retry} className="mt-2 text-muted">The balance is slow to arrive.</StillTrying>}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link href="/profile" className="press flex min-h-12 items-center justify-center rounded-full bg-brand font-semibold text-white">
          Open wallet
        </Link>
        <Link href="/scan" className="press flex min-h-12 items-center justify-center rounded-full bg-raised font-semibold">
          Check a token
        </Link>
      </div>
    </section>
  );
}
