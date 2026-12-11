import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UpDownColumns } from "@/components/charts";
import { FollowButton, TradeList } from "@/components/copy";
import { CountUp } from "@/components/count-up";
import { QuickBuy } from "@/components/quick-buy";
import { Reveal } from "@/components/reveal";
import { StickySide } from "@/components/sticky-side";
import { Toc } from "@/components/toc";
import { WalletAvatar } from "@/components/wallet-avatar";
import { shortAddress, usd, usdCompact } from "@/lib/format";
import { getSmartMoney } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Smart money: what top Solana memecoin wallets bought today",
  description: "The tokens bought in the last 24 hours by the wallets that pass Zolvy's copy tests and by traders with a known name, plus their latest trades in one feed.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Smart money</h1>
      <p className="mt-1 max-w-[76ch] text-muted">
        What the wallets from <Link href="/traders" className="font-semibold text-brand-text underline underline-offset-2">Top traders</Link> did in the last 24 hours: the tokens they bought, how many of them bought each one, and every trade in one feed.
      </p>
      <Toc items={[{ id: "bought", label: "Bought by most" }, { id: "hours", label: "Hour by hour" }, { id: "feed", label: "Latest trades" }, { id: "watched", label: "Wallets watched" }]} />
      <Suspense fallback={<div className="skeleton h-[720px] w-full rounded-[14px]" aria-label="Loading smart money" />}>
        <Smart />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Refreshes about every 10 minutes. A wallet buying a token is not a reason to buy it: read the token&apos;s checks first.</p>
    </main>
  );
}

async function Smart() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const smart = await getSmartMoney().catch(() => null);
  if (!smart) return <DidNotLoad className="rounded-card bg-card p-5">Smart money did not load.</DidNotLoad>;
  const labels = Object.fromEntries(smart.watched.filter((w) => w.name).map((w) => [w.wallet, w.name as string]));
  const agreed = smart.buys.filter((b) => b.buyers.length >= 2).length;
  const tiles: { label: string; value: number; format: "int" | "usd"; note: string }[] = [
    { label: "Wallets watched", value: smart.watched.length, format: "int", note: "worth copying and known names" },
    { label: "Tokens bought", value: smart.buys.length, format: "int", note: `in the last ${smart.hours} hours` },
    { label: "Bought by 2 or more", value: agreed, format: "int", note: "the same token, different wallets" },
    { label: "Money put in", value: smart.buys.reduce((sum, b) => sum + b.boughtUsd, 0), format: "usd", note: "across those tokens" },
  ];
  const boughtAll = smart.byHour.reduce((sum, h) => sum + h.up, 0);
  const soldAll = smart.byHour.reduce((sum, h) => sum + h.down, 0);
  const busiest = smart.byHour.reduce((best, h) => (h.up + h.down > best.up + best.down ? h : best), smart.byHour[0]);
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-card bg-card p-3">
            <dt className="text-[13px] text-muted">{t.label}</dt>
            <dd className="font-display text-xl font-bold tracking-tight"><CountUp value={t.value} format={t.format} /></dd>
            <dd className="hidden text-[12px] text-muted sm:block">{t.note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
        <StickySide from="xl" className="min-w-0">
        <section id="bought" aria-labelledby="bought-title" className="rounded-card bg-card py-4">
          <h2 id="bought-title" className="px-5 font-semibold">Bought by the most wallets</h2>
          <p className="px-5 text-sm text-muted">Tokens these wallets bought in the last {smart.hours} hours. The same token bought by several of them comes first.</p>
          {smart.buys.length === 0 ? (
            <p className="px-5 py-4 text-muted">None of the watched wallets bought a token in the last {smart.hours} hours.</p>
          ) : (
            <div className="px-5">
            <Reveal first={12} step={8} className="mt-1">
              {smart.buys.map((b, i) => (
                <li key={b.token} className="anim-in border-b border-line py-3 last:border-b-0" style={{ "--i": i % 12 } as React.CSSProperties}>
                  <div className="flex items-center gap-3">
                    <Link href={`/t/${b.token}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-sm font-semibold">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {b.image ? <img src={b.image} alt="" width={40} height={40} loading="lazy" className="size-10 object-cover" /> : b.symbol.slice(0, 1)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{b.symbol}</span>
                        <span className="block truncate text-[13px] text-muted">
                          {usd(b.price)} · last buy {b.lastBuyAt.slice(5, 16).replace("T", " ")} UTC
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold text-up">Bought {usdCompact(b.boughtUsd)}</span>
                        <span className={`block text-[12px] ${b.soldUsd > 0 ? "text-down" : "text-muted"}`}>{b.soldUsd > 0 ? `Sold ${usdCompact(b.soldUsd)}` : "None sold yet"}</span>
                      </span>
                    </Link>
                    <QuickBuy address={b.token} symbol={b.symbol} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${b.buyers.length >= 2 ? "bg-brand text-white" : "bg-raised"}`}>
                      {b.buyers.length} {b.buyers.length === 1 ? "wallet" : "wallets"}
                    </span>
                    {b.buyers.slice(0, 4).map((w) => (
                      <Link key={w.wallet} href={`/w/${w.wallet}`} className="flex items-center gap-1 rounded-full bg-raised py-0.5 pr-2 pl-0.5">
                        <WalletAvatar address={w.wallet} size={18} />
                        <span className={w.name ? "font-semibold" : "font-mono"}>{w.name ?? shortAddress(w.wallet)}</span>
                        <span className="text-muted">{usdCompact(w.usd)}</span>
                      </Link>
                    ))}
                    {b.buyers.length > 4 && <span className="text-muted">and {b.buyers.length - 4} more</span>}
                  </div>
                </li>
              ))}
            </Reveal>
            </div>
          )}
        </section>
        </StickySide>

        <StickySide from="xl" className="flex min-w-0 flex-col gap-4">
        <section id="hours" aria-labelledby="hours-title" className="rounded-card bg-card px-5 py-4">
          <h2 id="hours-title" className="font-semibold">Hour by hour</h2>
          <p className="mb-3 text-sm text-muted">
            What the watched wallets bought (up) and sold (down) in each of the last {smart.hours} hours, in dollars. Times are UTC.
          </p>
          <UpDownColumns slots={smart.byHour} label={`Dollars bought and sold per hour over ${smart.hours} hours`} />
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-raised px-2 py-2">
              <dt className="text-[12px] text-muted">Bought</dt>
              <dd className="font-semibold text-up">{usdCompact(boughtAll)}</dd>
            </div>
            <div className="rounded-xl bg-raised px-2 py-2">
              <dt className="text-[12px] text-muted">Sold</dt>
              <dd className="font-semibold text-down">{usdCompact(soldAll)}</dd>
            </div>
            <div className="rounded-xl bg-raised px-2 py-2">
              <dt className="text-[12px] text-muted">Busiest hour</dt>
              <dd className="font-semibold">{busiest && busiest.up + busiest.down > 0 ? busiest.label : "None"}</dd>
            </div>
          </dl>
        </section>

        <section id="feed" aria-labelledby="feed-title" className="rounded-card bg-card px-5 py-4">
          <h2 id="feed-title" className="font-semibold">Their latest trades</h2>
          <p className="text-sm text-muted">Every token buy and sell by the watched wallets, newest first. Copy opens the same swap after the token check.</p>
          <TradeList trades={smart.feed} showWallet filters labels={labels} />
        </section>
        </StickySide>
      </div>

      <section id="watched" aria-labelledby="watched-title" className="rounded-card bg-card px-5 py-4">
        <h2 id="watched-title" className="font-semibold">The {smart.watched.length} wallets being watched</h2>
        <p className="text-sm text-muted">Picked from Top traders: first the ones that pass the copy tests, then known names, then the highest ranked by hand.</p>
        <ul className="mt-2 grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
          {smart.watched.map((w) => (
            <li key={w.wallet} className="flex items-center gap-3 border-b border-line py-2">
              <Link href={`/w/${w.wallet}`} className="flex min-w-0 flex-1 items-center gap-3">
                <WalletAvatar address={w.wallet} size={32} />
                <span className={`truncate ${w.name ? "font-semibold" : "font-mono text-sm"}`}>{w.name ?? shortAddress(w.wallet)}</span>
              </Link>
              <FollowButton address={w.wallet} name={w.name ?? undefined} small />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
