import { ArrowDownUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FollowButton, TradeList } from "@/components/copy";
import { LivePrice, LiveTape, TapeToggle } from "@/components/live";
import { LocalPrice } from "@/components/local-money";
import { PriceChart } from "@/components/price-chart";
import { CopyText, RecentTracker, ShareButton } from "@/components/small";
import { SwapPanel } from "@/components/swap-panel";
import { Toc } from "@/components/toc";
import { WalletAvatar } from "@/components/wallet-avatar";
import { WatchButton } from "@/components/watchlist";
import { isAddress, SOL_MINT } from "@/lib/address";
import { AlertButton } from "@/components/alerts";
import { Ring } from "@/components/charts";
import { LimitPanel } from "@/components/limit-panel";
import { FullViewCard } from "@/components/mode";
import { CheckList, CheckTally, LEVEL_STATUS, Mark, RiskMeter, ScoreNote } from "@/components/risk";
import { RiskChange } from "@/components/risk-history";
import { StickySide } from "@/components/sticky-side";
import { TokenSkeleton } from "@/components/page-loading";
import { ShareCheck, TokenKeys, TokenNotes } from "@/components/token-extras";
import { runChecks, sellable, summarize, type Verdict } from "@/lib/checks";
import { getSolPrice } from "@/lib/coingecko";
import { exitLevel } from "@/lib/exit";
import { direction, percent, shortAddress, usd, usdCompact } from "@/lib/format";
import { shareMeta } from "@/lib/site";
import { getHoldersHistory, getLookalikes, getToken, getTopHolders, getTrades, type TokenDetail } from "@/lib/onchain";
import { getTokenWinners, type WalletTrade } from "@/lib/traders";
import { getView } from "@/lib/view";
import { PoweredBy } from "@/components/powered-by";

type Props = PageProps<"/t/[address]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  const token = isAddress(address) ? await getToken(address).catch(() => null) : null;
  if (!token) return { title: "Token not found" };
  const { verdict } = runChecks(token);
  const description = `${token.name} (${token.symbol}) on Solana: ${usd(token.price)}. Check result: ${verdict.label}. ${verdict.summary}`;
  return {
    title: `${token.symbol} price and safety check`,
    description,
    // The card itself comes from opengraph-image.tsx beside this page: the answer in its color, the risk and the price.
    ...shareMeta(`${token.symbol}: ${verdict.label}, risk ${verdict.score} of 100 | Zolvy`, description),
  };
}

export default function Page({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <Suspense fallback={<TokenSkeleton />}>
        <TokenView params={params} />
      </Suspense>
    </main>
  );
}

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const VERDICT_TONE: Record<Verdict["level"], string> = { clear: "text-up", slow: "text-caution", walk: "text-down" };
/** The jump links. Sections marked full are the detail that only the full view shows. */
const SECTIONS = [
  { id: "verdict", label: "Check result" },
  { id: "chart", label: "Chart" },
  { id: "swap", label: "Buy or sell" },
  { id: "flow", label: "Order flow", full: true },
  { id: "numbers", label: "Numbers", full: true },
  { id: "checks", label: "Checks and risk score" },
  { id: "traders", label: "Top traders", full: true },
  { id: "trades", label: "Latest trades", full: true },
  { id: "holders", label: "Holders", full: true },
  { id: "winners", label: "Who made money", full: true },
  { id: "notes", label: "Your note", full: true },
  { id: "pools", label: "Pools", full: true },
  { id: "about", label: "About" },
];

async function TokenView({ params }: { params: Props["params"] }) {
  const { address } = await params;
  const token = isAddress(address) ? await getToken(address).catch(() => null) : null;
  if (!token) {
    return (
      <div className="rounded-card bg-card p-5">
        <h1 className="font-display text-xl font-bold">Token not found</h1>
        <p className="mt-2 text-muted">CoinGecko has no Solana token at this address. Check the address, or the token may be too new to have a pool.</p>
        <Link href="/scan" className="press mt-4 inline-flex min-h-12 items-center rounded-full bg-raised px-6 font-semibold">Search again</Link>
      </div>
    );
  }
  // Only the chosen view is built: the simple view never fetches the traders, trades, holders or order flow.
  const [solPrice, view] = await Promise.all([getSolPrice().catch(() => null), getView()]);
  const full = view === "full";
  const { checks, verdict } = runChecks(token);
  // One pool money figure for the whole page: the one the checks judge, so the strip, the answer and the numbers agree.
  const money = sellable(token);
  const exit = exitLevel(money);
  const dir = direction(token.pool?.change.h24);
  const pool = token.pool;

  return (
    <>
      <RecentTracker token={{ address: token.address, symbol: token.symbol, image: token.image }} />
      {/* On a phone the name and address share the first row and the three actions fill the second, each the same width. */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-card font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {token.image ? <img src={token.image} alt="" width={48} height={48} className="size-12 object-cover" /> : token.symbol.slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-bold tracking-tight">{token.symbol}</h1>
          <p className="truncate text-sm text-muted">{token.name}</p>
        </div>
        <CopyText value={token.address} label={shortAddress(token.address)} className="shrink-0 font-mono" />
        <div className="grid w-full grid-cols-[1.2fr_1fr_1fr] gap-2 sm:flex sm:w-auto sm:items-center">
          <WatchButton token={{ address: token.address, symbol: token.symbol, name: token.name, image: token.image }} />
          <AlertButton address={token.address} symbol={token.symbol} price={token.price} liquidity={money} />
          <ShareButton title={`${token.symbol} on Zolvy`} />
          {full && <TapeToggle />}
        </div>
      </header>
      {full && (
        <div className="mt-2">
          <TokenKeys />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-card bg-card px-4 py-3">
        <div>
          {/* The price itself stays in the text colour: red here would read as danger next to a Clear answer. Only the changes are
              coloured. It shrinks a little on a narrow phone, and a very long tiny price may wrap rather than run off the card. */}
          <LivePrice address={token.address} initial={token.price} className="font-display text-[clamp(24px,8vw,32px)] leading-none font-bold tracking-tight [overflow-wrap:anywhere]" />
          <LocalPrice usd={token.price} className="mt-1" />
        </div>
        {/* Six facts: three across on a phone, one row from a tablet up. Nothing is cut off at the edge. */}
        <dl className="order-last grid w-full grid-cols-3 gap-x-4 gap-y-2.5 text-sm sm:grid-cols-6 lg:order-none lg:flex lg:w-auto lg:flex-1 lg:flex-wrap lg:gap-x-6 lg:gap-y-2">
          <Strip label="24h change" value={percent(pool?.change.h24)} tone={TONE[dir]} />
          <Strip label="1h change" value={percent(pool?.change.h1)} tone={TONE[direction(pool?.change.h1)]} />
          <Strip label="Market cap" value={usdCompact(token.marketCap ?? token.fdv)} />
          <Strip label="Pool money" value={usdCompact(money)} />
          <Strip label="24h volume" value={usdCompact(token.volume24h)} />
          <Strip label="Holders" value={token.info?.holderCount != null ? token.info.holderCount.toLocaleString("en-US") : "No data"} />
        </dl>
      </div>

      <div className="h-3" />
      <Toc items={full ? SECTIONS : SECTIONS.filter((s) => !s.full)} />

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-x-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1">
          <section id="verdict" aria-labelledby="verdict-title" className="rounded-card bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              {/* avoid-ai-design-ignore: SD5 (the answer is coloured by what it says, as DESIGN.md sets out) */}
              <h2 id="verdict-title" className={`text-lg font-bold ${VERDICT_TONE[verdict.level]}`}>
                <Mark status={LEVEL_STATUS[verdict.level]} /> {verdict.label}
              </h2>
              {exit && (
                <p className="flex items-center gap-1.5 text-sm text-muted">
                  <span aria-hidden="true" className="inline-flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i key={n} className={`h-3.5 w-1 rounded-sm bg-current ${n <= exit.notches ? "" : "opacity-25"}`} />
                    ))}
                  </span>
                  {exit.label}
                </p>
              )}
            </div>
            <p className="mt-2">{verdict.summary}</p>
            <div className="mt-3">
              <RiskMeter verdict={verdict} />
            </div>
            <p className="mt-3 rounded-xl bg-raised p-3 text-[15px]">{summarize(token, checks, verdict)}</p>
            <div className="mt-2">
              <RiskChange address={token.address} score={verdict.score} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <CheckTally checks={checks} />
              <a href="#checks" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-text underline underline-offset-2">Read all {checks.length} checks</a>
              <Link href={`/ask?q=${encodeURIComponent(`Explain the check result for ${token.symbol} (${token.address}) in plain words.`)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-text underline underline-offset-2">Ask Zolvy about it</Link>
              <ShareCheck
                card={{
                  title: `${token.symbol}: ${verdict.label}`,
                  big: `Risk ${verdict.score} of 100`,
                  tone: verdict.level === "clear" ? "up" : verdict.level === "walk" ? "down" : "flat",
                  lines: [verdict.summary.slice(0, 92), `${checks.filter((c) => c.status === "bad").length} problems, ${checks.filter((c) => c.status === "warn").length} to look at twice, ${verdict.counted} checks with data`],
                }}
              />
            </div>
            {token.launchpad && (
              <div className="mt-3 border-t border-line pt-3">
                {token.launchpad.completed ? (
                  <p className="text-sm">
                    <span className="font-semibold text-up">Graduated.</span> This token filled its launchpad bonding curve and now trades in an open pool.
                  </p>
                ) : (
                  <>
                    <p className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-semibold">Still on its bonding curve</span>
                      <span className="text-muted">{(token.launchpad.pct ?? 0).toFixed(0)}% of the way to graduating</span>
                    </p>
                    <span aria-hidden="true" className="mt-1 block h-2 overflow-hidden rounded-full bg-raised">
                      <i className={`grow-x block h-full rounded-full ${(token.launchpad.pct ?? 0) >= 60 ? "bg-caution" : "bg-brand"}`} style={{ width: `${Math.min(100, Math.max(0, token.launchpad.pct ?? 0))}%` }} />
                    </span>
                    <p className="mt-1 text-[13px] text-muted">Most tokens never finish the curve. Until it does, the only buyers and sellers are on the launchpad.</p>
                  </>
                )}
              </div>
            )}
          </section>

          <Suspense fallback={null}>
            <Lookalikes token={token} />
          </Suspense>

          <div id="chart">
            <PriceChart pools={token.pools.map((p) => ({ address: p.address, name: p.name, createdAt: p.createdAt }))} token={token.address} capFactor={token.price && (token.marketCap ?? token.fdv) ? (token.marketCap ?? token.fdv ?? 0) / token.price : null} />
          </div>

        </div>

        {/* One side column for the whole page height. It follows the page and both columns end together. */}
        <StickySide className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <SwapPanel token={{ address: token.address, symbol: token.symbol, decimals: token.decimals }} solPrice={solPrice} price={token.price} />
          {full && token.address !== SOL_MINT && <LimitPanel token={{ address: token.address, symbol: token.symbol, decimals: token.decimals }} price={token.price} />}
          <section aria-labelledby="glance-title" className="rounded-card bg-card p-5">
            <h2 id="glance-title" className="font-semibold">At a glance</h2>
            <div className="mt-3 flex items-center gap-4">
              <Ring value={verdict.score} label="Risk score" tone={verdict.band === "Low" ? "var(--up)" : verdict.band === "Moderate" ? "var(--caution)" : "var(--down)"} />
              <p className="min-w-0">
                <span className={`block font-semibold ${VERDICT_TONE[verdict.level]}`}>{verdict.label}</span>
                <span className="block text-sm text-muted">Risk {verdict.score} of 100, {verdict.band.toLowerCase()}</span>
                <a href="#checks" className="mt-1 inline-block text-sm font-semibold text-brand-text underline underline-offset-2">See why</a>
              </p>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-raised px-3 py-2">
                <dt className="text-[12px] text-muted">Selling again</dt>
                <dd className="font-semibold">{exit?.label ?? "No data"}</dd>
              </div>
              <div className="rounded-xl bg-raised px-3 py-2">
                <dt className="text-[12px] text-muted">Money in pools</dt>
                <dd className="font-semibold">{usdCompact(money)}</dd>
              </div>
              <div className="rounded-xl bg-raised px-3 py-2">
                <dt className="text-[12px] text-muted">Holders</dt>
                <dd className="font-semibold">{token.info?.holderCount != null ? token.info.holderCount.toLocaleString("en-US") : "No data"}</dd>
              </div>
              <div className="rounded-xl bg-raised px-3 py-2">
                <dt className="text-[12px] text-muted">Pool age</dt>
                <dd className="font-semibold">{pool?.ageHours == null ? "No data" : pool.ageHours < 1 ? "Under an hour" : pool.ageHours < 48 ? `${Math.round(pool.ageHours)} hours` : `${Math.round(pool.ageHours / 24)} days`}</dd>
              </div>
            </dl>
          </section>
          {full && (
            <div className="tape-col">
              <Suspense fallback={<div className="skeleton h-[560px] w-full rounded-[14px]" aria-label="Loading order flow" />}>
                <OrderFlow token={token} />
              </Suspense>
            </div>
          )}
        </StickySide>

        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1">
          {full && (
          <section id="numbers" aria-labelledby="numbers-title">
            <h2 id="numbers-title" className="mb-2 font-semibold">Numbers</h2>
            {pool?.h24 && (
              <div className="mb-3 rounded-card bg-card p-4">
                <Pressure buys={pool.h24.buys} sells={pool.h24.sells} label="Trades in the last 24 hours" />
              </div>
            )}
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Market cap" value={usdCompact(token.marketCap)} />
              <Stat label="If every token existed" value={usdCompact(token.fdv)} />
              <Stat label="Pool money" value={usdCompact(money)} />
              <Stat label="Holders" value={token.info?.holderCount != null ? token.info.holderCount.toLocaleString("en-US") : "No data"} />
              <Stat label="Price, 5 minutes" value={percent(pool?.change.m5)} tone={TONE[direction(pool?.change.m5)]} />
              <Stat label="Price, 1 hour" value={percent(pool?.change.h1)} tone={TONE[direction(pool?.change.h1)]} />
              <Stat label="Price, 6 hours" value={percent(pool?.change.h6)} tone={TONE[direction(pool?.change.h6)]} />
              <Stat label="Price, 24 hours" value={percent(pool?.change.h24)} tone={TONE[direction(pool?.change.h24)]} />
              <Stat label="Traded, 5 minutes" value={usdCompact(pool?.volume.m5)} />
              <Stat label="Traded, 1 hour" value={usdCompact(pool?.volume.h1)} />
              <Stat label="Traded, 6 hours" value={usdCompact(pool?.volume.h6)} />
              <Stat label="Traded, 24 hours" value={usdCompact(token.volume24h)} />
              <Stat label="Buys / sells, 1 hour" value={pool?.h1 ? `${pool.h1.buys} / ${pool.h1.sells}` : "No data"} />
              <Stat label="Buys / sells, 24 hours" value={pool?.h24 ? `${pool.h24.buys} / ${pool.h24.sells}` : "No data"} />
              <Stat label="Buyers / sellers, 24 hours" value={pool?.h24 ? `${pool.h24.buyers} / ${pool.h24.sellers}` : "No data"} />
              <Stat label="Total supply" value={token.totalSupply != null ? token.totalSupply.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 }) : "No data"} />
            </dl>
          </section>
          )}

          <section id="checks" aria-labelledby="checks-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="checks-title" className="font-semibold">{checks.length} checks before you buy</h2>
            <p className="text-sm text-muted">
              {verdict.counted} of {verdict.total} had data. Tap a check to see why it matters, how it is judged and what you can do.
            </p>
            <div className="mt-3 rounded-xl border border-line p-3">
              <RiskMeter verdict={verdict} />
            </div>
            <div className="mt-3">
              <CheckTally checks={checks} />
            </div>
            <div className="mt-4">
              <CheckList checks={checks} />
            </div>
            <div className="mt-3">
              <ScoreNote />
            </div>
            <p className="pt-3 text-[13px] text-muted">
              <PoweredBy /> Checks describe what was found. They are not advice.{" "}
              <Link href="/learn" className="font-semibold whitespace-nowrap text-brand-text underline underline-offset-2">What do these words mean?</Link>
            </p>
          </section>

          {/* Who trades it, who holds it and who made money on it: the detail the full view adds. */}
          {full && (
          <div className="flex flex-col gap-4">
            <Suspense fallback={<div className="skeleton h-96 w-full rounded-[14px]" aria-label="Loading traders, trades and holders" />}>
              <People token={token} />
            </Suspense>

            <Suspense fallback={<div className="skeleton h-72 w-full rounded-[14px]" aria-label="Loading the most profitable traders" />}>
              <WinnersList address={token.address} symbol={token.symbol} />
            </Suspense>

            <TokenNotes address={token.address} symbol={token.symbol} />
          </div>
          )}

          {full && (
          <section id="pools" aria-labelledby="pools-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="pools-title" className="font-semibold">Pools</h2>
            <p className="text-sm text-muted">Where this token trades. More money in a pool means your trade moves the price less.</p>
            {token.pools.length === 0 && <p className="py-3 text-muted">No pool on record.</p>}
            <ul className="mt-1">
              {token.pools.map((p) => (
                <li key={p.address} className="border-b border-line py-2.5 text-sm last:border-b-0">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-semibold">{p.name}</span>
                    <span className="shrink-0 font-semibold">{usdCompact(p.liquidity)} in pool</span>
                  </p>
                  {/* The small print runs as one line on a wide screen and breaks between its parts on a phone. */}
                  <p className="flex flex-wrap justify-between gap-x-3 text-[12px] text-muted">
                    <span className="whitespace-nowrap">
                      <span className="font-mono">{shortAddress(p.address)}</span>
                      {p.createdAt ? `, since ${p.createdAt.slice(0, 10)}` : ""}
                    </span>
                    <span className="whitespace-nowrap">{usdCompact(p.volume24h)} traded in 24h, {(exitLevel(p.liquidity)?.label ?? "no data").toLowerCase()}</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
          )}

          <section id="about" aria-labelledby="about-title" className="rounded-card bg-card p-5">
            <h2 id="about-title" className="font-semibold">About {token.name}</h2>
            {token.info && token.info.categories.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {token.info.categories.map((c) => (
                  <li key={c} className="rounded-full bg-raised px-3 py-1 text-[13px]">{c}</li>
                ))}
              </ul>
            )}
            <p className="mt-3 line-clamp-[10] text-[15px] whitespace-pre-line text-muted">{token.info?.description?.replace(/\s*\n\s*/g, "\n").trim() || "CoinGecko has no description for this token. That is normal for new tokens."}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {token.info?.website && <Outside href={token.info.website} label="Website" />}
              {token.info?.twitter && <Outside href={`https://x.com/${encodeURIComponent(token.info.twitter)}`} label="X" />}
              {token.info?.telegram && <Outside href={`https://t.me/${encodeURIComponent(token.info.telegram)}`} label="Telegram" />}
              {token.info?.discord && <Outside href={token.info.discord} label="Discord" />}
              <Outside href={`https://solscan.io/token/${token.address}`} label="Solscan" />
              <Outside href={`https://www.geckoterminal.com/solana/tokens/${token.address}`} label="GeckoTerminal" />
            </ul>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex flex-wrap gap-x-2"><dt className="text-muted">Token address</dt><dd className="font-mono break-all">{token.address}</dd></div>
              {token.info?.creator && (
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-muted">Created by</dt>
                  <dd><Link href={`/w/${token.info.creator}`} className="font-mono text-brand-text underline underline-offset-2">{shortAddress(token.info.creator)}</Link></dd>
                </div>
              )}
              <div className="flex gap-x-2"><dt className="text-muted">Decimals</dt><dd>{token.decimals}</dd></div>
            </dl>
            <p className="mt-2 text-[13px] text-muted">Links are as listed at CoinGecko. Check the address bar before you connect a wallet anywhere.</p>
          </section>

          {!full && <FullViewCard>The full view adds the live order flow, every number, the top traders, the latest trades, the holders, who made money on it and its pools.</FullViewCard>}
        </div>
      </div>
    </>
  );
}

/** The wallets with the most realised profit on this token, and how many of them are still in it. */
async function WinnersList({ address, symbol }: { address: string; symbol: string }) {
  const data = await getTokenWinners(address).catch(() => null);
  if (!data) return null;
  const signed = (v: number) => `${v >= 0 ? "+" : "-"}${usdCompact(Math.abs(v))}`;
  return (
    <section id="winners" aria-labelledby="winners-title" className="rounded-card bg-card px-5 py-4">
      <h2 id="winners-title" className="font-semibold">Who made money on {symbol}</h2>
      {!data.supported ? (
        <p className="text-sm text-muted">CoinGecko has no profit ranking for this token. It keeps one only for tokens created after September 2023, and not for stablecoins.</p>
      ) : data.rows.length === 0 ? (
        <p className="text-sm text-muted">No wallet trading by hand shows a profit on this token yet.</p>
      ) : (
        <>
          <p className="text-sm text-muted">
            Most realised profit, wallets that trade by hand. <span className="font-semibold text-text">{data.stillIn}</span> of them still hold some, <span className="font-semibold text-text">{data.out}</span> have sold out.
          </p>
          {/* One row per wallet at every width. If the buttons do not fit beside the text they drop under it, so nothing is cut off or pushed off screen. */}
          <ul className="mt-1">
            {data.rows.map((w, i) => (
              <li key={w.wallet} className="anim-in flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-b border-line py-2 last:border-b-0" style={{ "--i": i } as React.CSSProperties}>
                <Link href={`/w/${w.wallet}`} className="flex min-w-[200px] flex-1 items-center gap-3">
                  <WalletAvatar address={w.wallet} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm ${w.name ? "font-semibold" : "font-mono"}`}>{w.name ?? shortAddress(w.wallet)}</span>
                    <span className="block text-[12px] text-muted">
                      <span className="whitespace-nowrap">{w.buys} {w.buys === 1 ? "buy" : "buys"}, {w.sells} {w.sells === 1 ? "sell" : "sells"},</span>{" "}
                      <span className="whitespace-nowrap">{w.heldPct == null ? "holding not known" : w.heldPct < 5 ? "sold out" : `still holds ${Math.round(w.heldPct)}%`}</span>
                    </span>
                  </span>
                  <span className={`shrink-0 text-sm font-semibold ${w.realizedUsd >= 0 ? "text-up" : "text-down"}`}>{signed(w.realizedUsd)}</span>
                </Link>
                <FollowButton address={w.wallet} name={w.name ?? undefined} small />
              </li>
            ))}
          </ul>
          <p className="pt-2 text-[13px] text-muted"><PoweredBy /> Top trader data is in beta. When the winners have sold out, they are not waiting for a higher price.</p>
        </>
      )}
    </section>
  );
}

async function People({ token }: { token: TokenDetail }) {
  const pool = token.pool?.address ?? null;
  const [holders, activity] = await Promise.all([
    getTopHolders(token.address).catch(() => []),
    pool ? getTrades(pool, token.address).catch(() => ({ trades: [], traders: [] })) : Promise.resolve({ trades: [], traders: [] }),
  ]);
  const trades: WalletTrade[] = activity.trades.map((t) => ({ ...t, token: token.address, symbol: token.symbol, image: token.image }));
  const split = token.info?.split;
  return (
    <>
      <section id="traders" aria-labelledby="traders-title" className="rounded-card bg-card px-5 py-4">
        <h2 id="traders-title" className="font-semibold">Top traders of this token</h2>
        <p className="text-sm text-muted">Wallets with the most volume in the last 300 trades of the main pool. Open one to see how it trades, or follow it.</p>
        {activity.traders.length === 0 && <p className="py-4 text-muted">No recent trades.</p>}
        <ul className="mt-1">
          {activity.traders.map((t) => (
            <li key={t.wallet} className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-b border-line py-2.5 last:border-b-0">
              <Link href={`/w/${t.wallet}`} aria-label={`Open trader ${shortAddress(t.wallet)}`}><WalletAvatar address={t.wallet} /></Link>
              <Link href={`/w/${t.wallet}`} className="min-w-[150px] flex-1">
                <span className="block font-mono text-sm text-brand-text underline underline-offset-2">{shortAddress(t.wallet)}</span>
                {/* Each figure stays whole. On a narrow screen the line breaks between figures instead of cutting one off. */}
                <span className="block text-[13px]">
                  <span className="whitespace-nowrap"><span className="text-up">Bought {usdCompact(t.boughtUsd)}</span><span className="text-muted">,</span></span>{" "}
                  <span className="whitespace-nowrap"><span className="text-down">sold {usdCompact(t.soldUsd)}</span><span className="text-muted">,</span></span>{" "}
                  <span className="whitespace-nowrap text-muted">{t.trades} {t.trades === 1 ? "trade" : "trades"}</span>
                </span>
              </Link>
              <FollowButton address={t.wallet} small />
            </li>
          ))}
        </ul>
      </section>

      <section id="trades" aria-labelledby="trades-title" className="rounded-card bg-card px-5 py-4">
        <h2 id="trades-title" className="font-semibold">Latest trades</h2>
        <p className="text-sm text-muted">Tap a picture to open that wallet. Follow adds it to Copy trade. Copy opens the same buy or sell for you.</p>
        <TradeList trades={trades} showWallet follow filters />
      </section>

      <section id="holders" aria-labelledby="holders-title" className="rounded-card bg-card px-5 py-4">
        <h2 id="holders-title" className="font-semibold">Holders</h2>
        {split && (
          <div className="mt-2">
            <div aria-hidden="true" className="flex h-3 overflow-hidden rounded-full bg-raised">
              <i className="h-full bg-down" style={{ width: `${split.top10}%` }} />
              <i className="h-full bg-caution" style={{ width: `${split.next10}%` }} />
              <i className="h-full bg-brand" style={{ width: `${split.next20}%` }} />
              <i className="h-full bg-up" style={{ width: `${split.rest}%` }} />
            </div>
            <p className="mt-1 text-[13px] text-muted">
              The top 10 hold {split.top10.toFixed(1)}%, the next 10 hold {split.next10.toFixed(1)}%, the next 20 hold {split.next20.toFixed(1)}% and everyone else holds {split.rest.toFixed(1)}%.
            </p>
          </div>
        )}
        <Suspense fallback={null}>
          <HoldersTrend address={token.address} />
        </Suspense>
        {holders.length === 0 && <p className="py-4 text-muted">No holder list for this token.</p>}
        <ul className="mt-1">
          {holders.map((h) => (
            <li key={h.address} className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
              <span className="w-5 text-sm text-muted">{h.rank}</span>
              <WalletAvatar address={h.address} size={28} />
              {/* A name here is CoinGecko's label for that wallet. The address stays beside it so it is never mistaken for one of the reader's own wallets. */}
              <Link href={`/w/${h.address}`} className="min-w-0 flex-1 truncate text-sm underline-offset-2 hover:underline">
                {h.label && <span className="mr-2 font-semibold">{h.label}</span>}
                <span className={`font-mono ${h.label ? "text-[12px] text-muted" : ""}`}>{shortAddress(h.address)}</span>
              </Link>
              <span aria-hidden="true" className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-raised sm:block">
                <i className="block h-full rounded-full bg-text" style={{ width: `${Math.min(100, (h.pct ?? 0) * 2)}%` }} />
              </span>
              <span className="w-14 text-right text-sm font-semibold">{h.pct != null ? `${h.pct.toFixed(1)}%` : "No data"}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Warns when another token trades under the same symbol, since copycats rely on people not checking the address. */
async function Lookalikes({ token }: { token: TokenDetail }) {
  const others = await getLookalikes(token.symbol, token.address).catch(() => []);
  if (others.length === 0) return null;
  // Compared with the money in all of this token's pools, so a large token is not flagged over one small pool.
  const mine = sellable(token) ?? 0;
  const bigger = others.filter((o) => (o.liquidityUsd ?? 0) >= 50_000 && (o.liquidityUsd ?? 0) >= mine * 5);
  return (
    <section aria-labelledby="same-title" className="rounded-card bg-card p-5">
      <h2 id="same-title" className={`font-bold ${bigger.length ? "text-down" : ""}`}>
        {bigger.length ? <><Mark status="bad" /> A much bigger token is also called {token.symbol}</> : `Other tokens are also called ${token.symbol}`}
      </h2>
      <p className="mt-1 text-[15px] text-muted">
        {bigger.length
          ? "This may be a copy of it. Anyone can give a token any name, so compare the addresses before you buy."
          : "Anyone can give a token any name. Make sure this address is the one you were looking for."}
      </p>
      <ul className="mt-2">
        {(bigger.length ? bigger : others).slice(0, 3).map((o) => (
          <li key={o.key} className="border-b border-line last:border-b-0">
            <Link href={o.href} className="flex min-h-11 items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                <span className="font-semibold">{o.symbol}</span> <span className="font-mono text-[12px] text-muted">{shortAddress(o.key)}</span>
              </span>
              <span className="shrink-0 text-muted">{usdCompact(o.liquidityUsd)} in pool</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How the number of holders moved over the token's whole life (or its last 30 days when it is young), as one small line. */
async function HoldersTrend({ address }: { address: string }) {
  const points = await getHoldersHistory(address).catch(() => []);
  if (points.length < 3) return null;
  const counts = points.map((p) => p.count);
  const min = Math.min(...counts);
  const span = Math.max(...counts) - min || 1;
  const first = counts[0];
  const last = counts[counts.length - 1];
  const change = first > 0 ? ((last - first) / first) * 100 : null;
  const weekly = points.length > 1 && Date.parse(points[1].date) - Date.parse(points[0].date) > 3 * 86_400_000;
  const when = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const path = counts.map((c, i) => `${((i / (counts.length - 1)) * 300).toFixed(1)},${(46 - ((c - min) / span) * 42).toFixed(1)}`).join(" ");
  return (
    <div className="mt-2 rounded-xl bg-raised p-3">
      <p className="flex items-baseline justify-between gap-2 text-sm">
        <span>
          Holders since {when(points[0].date)}: <span className="font-semibold">{first.toLocaleString("en-US")}</span> to <span className="font-semibold">{last.toLocaleString("en-US")}</span>
        </span>
        {change != null && <span className={`shrink-0 whitespace-nowrap ${TONE[direction(change)]}`}>{percent(change)}</span>}
      </p>
      <svg aria-hidden="true" viewBox="0 0 300 50" preserveAspectRatio="none" className={`mt-2 h-12 w-full ${TONE[direction(change)]}`}>
        <polyline points={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="text-[12px] text-muted">A falling line means people are leaving. From {when(points[0].date)} to {when(points[points.length - 1].date)}, {weekly ? "one count a week" : "one count a day"}.</p>
    </div>
  );
}

/** Share of buys against sells, drawn as one two-colour bar. */
function Pressure({ buys, sells, label }: { buys: number; sells: number; label: string }) {
  const total = buys + sells;
  if (total === 0) return <p className="text-sm text-muted">{label}: none.</p>;
  const share = Math.round((buys / total) * 100);
  return (
    <div>
      <p className="text-[13px] text-muted">{label}</p>
      <div className="mt-1 flex items-center gap-2 text-sm font-semibold">
        <span className="text-up">Buys {share}%</span>
        <span aria-hidden="true" className="flex h-2 flex-1 overflow-hidden rounded-full bg-down">
          <i className="grow-x h-full bg-up" style={{ width: `${share}%` }} />
        </span>
        <span className="text-down">{100 - share}% Sells</span>
      </div>
    </div>
  );
}

/** The latest trades as a narrow tape, shown beside the chart on wide screens. */
/** Who is buying and selling right now: the split of the last hour, then the latest trades as they come in. */
async function OrderFlow({ token }: { token: TokenDetail }) {
  const pool = token.pool;
  const activity = pool ? await getTrades(pool.address, token.address).catch(() => ({ trades: [], traders: [] })) : { trades: [], traders: [] };
  const hour = pool?.h1;
  return (
    <section id="flow" aria-labelledby="flow-title" className="rounded-card bg-card p-5">
      <h2 id="flow-title" className="flex items-center gap-2 font-semibold">
        <ArrowDownUp aria-hidden="true" className="size-[18px] text-muted" />
        Order flow
      </h2>
      <div className="mt-3">
        {hour && hour.buys + hour.sells > 0 ? (
          <Pressure buys={hour.buys} sells={hour.sells} label={`Last hour: ${hour.buys} buys, ${hour.sells} sells`} />
        ) : (
          <p className="rounded-xl bg-raised px-3 py-2 text-sm text-muted">Nobody traded it in the last hour.</p>
        )}
      </div>
      {pool ? <LiveTape pool={pool.address} token={token.address} initial={activity.trades} /> : <p className="py-4 text-sm text-muted">No pool, so no trades.</p>}
      <p className="pt-2 text-[12px] text-muted">The bar behind a row shows its size next to the others. Tap a picture to open that wallet.</p>
    </section>
  );
}

function Strip({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0 lg:shrink-0">
      <dt className="truncate text-[12px] text-muted">{label}</dt>
      <dd className={`truncate font-semibold ${tone}`}>{value}</dd>
    </div>
  );
}

function Outside({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <a href={href} target="_blank" rel="noopener" className="press flex min-h-10 items-center rounded-full bg-raised px-4 text-sm font-semibold">{label}</a>
    </li>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-card bg-card p-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`mt-0.5 font-semibold ${tone}`}>{value}</dd>
    </div>
  );
}
