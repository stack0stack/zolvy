import { connection } from "next/server";
// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { BadgeCheck, ChartNoAxesColumn, Check, Flame, Hand, Radio, Trophy, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FollowButton } from "@/components/copy";
import { CountUp } from "@/components/count-up";
import { QuickBuy } from "@/components/quick-buy";
import { StickySide } from "@/components/sticky-side";
import { Toc } from "@/components/toc";
import { TraderBoard, TraderRow } from "@/components/trader-board";
import { WalletAvatar } from "@/components/wallet-avatar";
import { shortAddress, usdCompact } from "@/lib/format";
import { getHotTraders, getMemeTraders, getSmartMoney, getWorthCopying } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Top Solana memecoin traders and wallets worth copying",
  description: "The wallets with the most realised profit on today's most traded Solana memecoins, the ones that pass three plain tests before you copy them, traders with a known name, and what they bought in the last 24 hours.",
};

const SECTIONS = [
  { id: "top", label: "Top memecoin traders" },
  { id: "copy", label: "Worth copying" },
  { id: "source", label: "Where profit came from" },
  { id: "buys", label: "What they bought" },
  { id: "named", label: "Known names" },
  { id: "hot", label: "Hot right now" },
  { id: "careful", label: "Before you copy" },
];
const signed = (v: number | null) => (v == null ? "No data" : `${v >= 0 ? "+" : "-"}${usdCompact(Math.abs(v))}`);

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Traders</h1>
      <p className="mt-1 max-w-[76ch] text-muted">Who is making money on the memecoins trading most right now, and which of those wallets hold up when you look at everything they have done. Follow up to 10 to get their trades in Copy trade.</p>
      <Toc items={SECTIONS} />

      <Suspense fallback={<div className="skeleton mb-4 h-[76px] w-full rounded-[14px]" aria-label="Loading numbers" />}>
        <Numbers />
      </Suspense>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_440px] xl:items-start">
        <section id="top" aria-labelledby="top-title" className="min-w-0 rounded-card bg-card px-5 py-4">
          <h2 id="top-title" className="flex items-center gap-2 font-semibold">
            <Trophy aria-hidden="true" className="size-[18px] text-caution" />
            Top memecoin traders
          </h2>
          <p className="text-sm text-muted">Realised profit on today&apos;s most traded memecoins, added up per wallet. Trading by hand leaves out wallets with more than 150 trades on one token, and wallets that sold without ever buying.</p>
          <Suspense fallback={<div className="skeleton mt-3 h-[720px] w-full" aria-label="Loading traders" />}>
            <Top />
          </Suspense>
        </section>

        <StickySide from="xl" className="flex min-w-0 flex-col gap-4">
          <section id="copy" aria-labelledby="copy-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="copy-title" className="flex items-center gap-2 font-semibold">
              <Hand aria-hidden="true" className="size-[18px] text-up" />
              Worth copying
            </h2>
            <p className="text-sm text-muted">Top traders that also pass three tests on their whole wallet, not only on today&apos;s tokens.</p>
            <ul className="mt-2 flex flex-wrap gap-1.5 text-[13px]">
              {["Trades by hand", "Whole wallet in profit", "Half or more of sold tokens won"].map((rule) => (
                <li key={rule} className="flex items-center gap-1 rounded-full bg-raised px-2.5 py-1">
                  <Check aria-hidden="true" className="size-3.5 text-up" />
                  {rule}
                </li>
              ))}
            </ul>
            <Suspense fallback={<div className="skeleton mt-3 h-80 w-full" aria-label="Loading wallets" />}>
              <WorthCopying />
            </Suspense>
          </section>

          <section id="buys" aria-labelledby="buys-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="buys-title" className="flex items-center gap-2 font-semibold">
              <Radio aria-hidden="true" className="size-[18px] text-brand-text" />
              What they bought in 24 hours
            </h2>
            <p className="text-sm text-muted">Tokens bought by the wallets above. More wallets on the same token comes first.</p>
            <Suspense fallback={<div className="skeleton mt-3 h-64 w-full" aria-label="Loading buys" />}>
              <Buys />
            </Suspense>
          </section>

          <section id="source" aria-labelledby="source-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="source-title" className="flex items-center gap-2 font-semibold">
              <ChartNoAxesColumn aria-hidden="true" className="size-[18px] text-muted" />
              Where the profit came from
            </h2>
            <p className="text-sm text-muted">Realised profit of the by-hand traders, added up per token.</p>
            <Suspense fallback={<div className="skeleton mt-3 h-56 w-full" aria-label="Loading chart" />}>
              <Source />
            </Suspense>
          </section>
        </StickySide>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <StickySide className="flex min-w-0 flex-col gap-4">
          <section id="named" aria-labelledby="named-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="named-title" className="flex items-center gap-2 font-semibold">
              <BadgeCheck aria-hidden="true" className="size-[18px] text-brand-text" />
              Traders with a known name
            </h2>
            <p className="text-sm text-muted">Wallets among today&apos;s top traders that CoinGecko has a public name for, such as an X account. Zolvy does not add names of its own.</p>
            <Suspense fallback={<div className="skeleton mt-3 h-48 w-full" aria-label="Loading names" />}>
              <Named />
            </Suspense>
          </section>

          <section id="careful" aria-labelledby="careful-title" className="rounded-card bg-card p-5">
            <h2 id="careful-title" className="flex items-center gap-2 font-semibold">
              <TriangleAlert aria-hidden="true" className="size-[18px] text-caution" />
              Before you copy anyone
            </h2>
            <ul className="mt-2 grid gap-2 text-sm">
              <li className="rounded-xl bg-raised p-3">
                <p className="font-semibold">You buy after them</p>
                <p className="mt-1 text-muted">By the time a trade shows up here the price has already moved. Each trade in a feed shows how far, and the Copy form repeats it.</p>
              </li>
              <li className="rounded-xl bg-raised p-3">
                <p className="font-semibold">A watched wallet knows it is watched</p>
                <p className="mt-1 text-muted">A public wallet with many copiers can buy on that wallet and sell from others into the people who follow. Well known traders have been accused of exactly this.</p>
              </li>
              <li className="rounded-xl bg-raised p-3">
                <p className="font-semibold">Check the token, not the trader</p>
                <p className="mt-1 text-muted">Copy opens the swap only after the token&apos;s checks and risk score. A good wallet buying a token you cannot sell is still a token you cannot sell.</p>
              </li>
            </ul>
          </section>
        </StickySide>

        <StickySide className="min-w-0">
          <section id="hot" aria-labelledby="hot-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="hot-title" className="flex items-center gap-2 font-semibold">
              <Flame aria-hidden="true" className="size-[18px] text-caution" />
              Hot right now
            </h2>
            <p className="text-sm text-muted">Most volume in the latest trades of the busiest Solana pools. This is activity, not profit.</p>
            <Suspense fallback={<div className="skeleton mt-3 h-64 w-full" aria-label="Loading traders" />}>
              <Hot />
            </Suspense>
          </section>
        </StickySide>
      </div>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Top trader data is in beta at CoinGecko and refreshes here about every 10 minutes. A past profit does not tell you the next trade will win.</p>
    </main>
  );
}

async function Numbers() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const board = await getMemeTraders().catch(() => null);
  if (!board) return null;
  const tiles = [
    { label: "Memecoins read", value: board.tokens.length, note: "trending, PumpSwap and pump.fun" },
    { label: "Wallets found", value: board.wallets, note: `from ${board.rows.toLocaleString("en-US")} top trader rows` },
    { label: "Trading by hand", value: board.handCount, note: "the rest trade like bots" },
    { label: "With a known name", value: board.named.length, note: "from CoinGecko address labels" },
  ];
  return (
    <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-card bg-card p-3">
          <dt className="text-[13px] text-muted">{t.label}</dt>
          <dd className="font-display text-xl font-bold tracking-tight"><CountUp value={t.value} /></dd>
          <dd className="hidden text-[12px] text-muted sm:block">{t.note}</dd>
        </div>
      ))}
    </dl>
  );
}

async function Top() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const board = await getMemeTraders().catch(() => null);
  if (!board) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  return (
    <>
      <TraderBoard board={board} />
      <p className="pt-3 text-[13px] text-muted">
        Read from: {board.tokens.slice(0, 12).map((t, i) => (
          <span key={t.address}>
            {i > 0 && ", "}
            <Link href={`/t/${t.address}`} className="font-semibold underline-offset-2 hover:underline">{t.symbol}</Link>
          </span>
        ))}
        {board.tokens.length > 12 ? ` and ${board.tokens.length - 12} more.` : "."}
      </p>
    </>
  );
}

/** The by-hand traders' realised profit added up per token, as bars. Shows whether one token carries the whole list. */
async function Source() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const board = await getMemeTraders().catch(() => null);
  if (!board) return <DidNotLoad className="py-4">This chart did not load.</DidNotLoad>;
  const byToken = new Map<string, { address: string; symbol: string; usd: number; wallets: number }>();
  for (const trader of board.hand) {
    for (const k of trader.tokens) {
      if (k.realizedUsd <= 0) continue;
      const row = byToken.get(k.address) ?? { address: k.address, symbol: k.symbol, usd: 0, wallets: 0 };
      row.usd += k.realizedUsd;
      row.wallets += 1;
      byToken.set(k.address, row);
    }
  }
  const rows = [...byToken.values()].sort((a, b) => b.usd - a.usd).slice(0, 8);
  if (rows.length === 0) return <p className="py-4 text-muted">No profit on record for these traders right now.</p>;
  const peak = rows[0].usd;
  const total = rows.reduce((sum, r) => sum + r.usd, 0);
  return (
    <>
      <ul className="mt-2">
        {rows.map((r, i) => (
          <li key={r.address} className="anim-in" style={{ "--i": i } as React.CSSProperties}>
            <Link href={`/t/${r.address}`} className="block py-1.5">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-semibold">{r.symbol}</span>
                <span className="shrink-0 whitespace-nowrap">
                  <span className="font-semibold text-up">{signed(r.usd)}</span><span className="text-muted">, {r.wallets} {r.wallets === 1 ? "wallet" : "wallets"}</span>
                </span>
              </span>
              <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-full bg-raised">
                <i className="grow-x block h-full rounded-full bg-up" style={{ width: `${Math.max(2, (r.usd / peak) * 100)}%` }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="pt-2 text-[13px] text-muted">
        {rows[0].symbol} alone is {Math.round((rows[0].usd / total) * 100)}% of the profit shown. A list that leans on one token says more about that token than about the traders.
      </p>
    </>
  );
}

async function WorthCopying() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const rows = await getWorthCopying().catch(() => null);
  if (!rows) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  if (rows.length === 0) return <p className="py-4 text-muted">None of today&apos;s top traders passes all three tests right now. Come back later, or look through the ranked list.</p>;
  return (
    <ul className="mt-1">
      {rows.slice(0, 8).map((t, i) => (
        <li key={t.wallet} className="anim-in border-b border-line py-3 last:border-b-0" style={{ "--i": i } as React.CSSProperties}>
          <div className="flex items-center gap-3">
            <Link href={`/w/${t.wallet}`} aria-label={`Open ${t.name ?? shortAddress(t.wallet)}`} className="shrink-0">
              <WalletAvatar address={t.wallet} />
            </Link>
            <Link href={`/w/${t.wallet}`} className="min-w-0 flex-1">
              <span className={`block truncate font-semibold ${t.name ? "" : "font-mono text-[15px]"}`}>{t.name ?? shortAddress(t.wallet)}</span>
              <span className="block truncate text-[13px] text-muted">
                Won on {t.wins} of today&apos;s tokens, <span className="text-up">{signed(t.realizedUsd)}</span> on them
              </span>
            </Link>
            <FollowButton address={t.wallet} name={t.name ?? undefined} small />
          </div>
          <dl className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[12px]">
            <div className="rounded-lg bg-raised px-1 py-1.5">
              <dt className="text-muted">Whole wallet</dt>
              <dd className="font-semibold text-up">{signed(t.report.realizedUsd)}</dd>
            </div>
            <div className="rounded-lg bg-raised px-1 py-1.5">
              <dt className="text-muted">Tokens won</dt>
              <dd className="font-semibold">{Math.round(t.report.winRate ?? 0)}%</dd>
            </div>
            <div className="rounded-lg bg-raised px-1 py-1.5">
              <dt className="text-muted">Trades per token</dt>
              <dd className="font-semibold">{Math.max(1, Math.round(t.trades / Math.max(1, t.tokens.length)))}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

async function Buys() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const smart = await getSmartMoney().catch(() => null);
  if (!smart) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  if (smart.buys.length === 0) return <p className="py-4 text-muted">None of the {smart.watched.length} wallets bought a token in the last 24 hours.</p>;
  return (
    <>
      <ul className="mt-1">
        {smart.buys.slice(0, 6).map((b) => (
          <li key={b.token} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
            <Link href={`/t/${b.token}`} className="flex min-w-0 flex-1 items-center gap-3">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-sm font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {b.image ? <img src={b.image} alt="" width={36} height={36} loading="lazy" className="size-9 object-cover" /> : b.symbol.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{b.symbol}</span>
                <span className="block truncate text-[13px] text-muted">
                  {b.buyers.length} of {smart.watched.length} wallets bought {usdCompact(b.boughtUsd)}
                  {b.sellers > 0 ? `, ${b.sellers} already sold` : ""}
                </span>
              </span>
            </Link>
            <QuickBuy address={b.token} symbol={b.symbol} />
          </li>
        ))}
      </ul>
      <Link href="/smart" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">
        Open Smart money: all {smart.buys.length} tokens and the live feed
      </Link>
    </>
  );
}

async function Named() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const board = await getMemeTraders().catch(() => null);
  if (!board) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  if (board.named.length === 0) {
    return <p className="py-4 text-muted">No named wallet is among the top traders of today&apos;s tokens right now. Names appear here when a known wallet trades one of them. You can also follow any wallet by address in Copy trade and give it your own name.</p>;
  }
  return (
    <ul>
      {board.named.map((t) => (
        <TraderRow key={t.wallet} trader={t} />
      ))}
    </ul>
  );
}

async function Hot() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const rows = await getHotTraders().catch(() => null);
  if (!rows) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  if (rows.length === 0) return <p className="py-4 text-muted">No trades in the hot pools right now.</p>;
  return (
    <ul className="mt-1">
      {rows.slice(0, 12).map((t) => (
        <li key={t.wallet} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
          <WalletAvatar address={t.wallet} />
          <Link href={`/w/${t.wallet}`} className="min-w-0 flex-1">
            <span className="block truncate">
              <span className="font-mono text-sm text-brand-text underline underline-offset-2">{shortAddress(t.wallet)}</span>
              {t.busy && <span className="ml-2 rounded-md bg-raised px-1.5 py-0.5 text-[12px] text-muted">Trades like a bot</span>}
            </span>
            <span className="block truncate text-[13px] text-muted">
              {usdCompact(t.volumeUsd)} in {t.trades} trades: {t.tokens.slice(0, 3).join(", ")}
            </span>
          </Link>
          <FollowButton address={t.wallet} small />
        </li>
      ))}
    </ul>
  );
}
