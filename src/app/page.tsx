// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { Activity, CalendarDays, ChartLine, Sunrise, ChartPie, Copy, Fish, Flame, Grid3x3, Layers, Lightbulb, Newspaper, Radar, Radio, Rocket, Scale, ScanLine, Smile, Users, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ShareBar, SignedBar, Sparkline } from "@/components/charts";
import { CoinTable, type CoinTab } from "@/components/coin-table";
import { FollowButton, TradeList } from "@/components/copy";
import { HomeCustomize, HomeSlot } from "@/components/home-slots";
import { Onboarding } from "@/components/onboarding";
import { PulseBoard } from "@/components/pulse-board";
import { RecentTokens } from "@/components/small";
import { SmartCard } from "@/components/smart-card";
import { StickySide } from "@/components/sticky-side";
import { Toc } from "@/components/toc";
import { WalletAvatar } from "@/components/wallet-avatar";
import { WalletCard } from "@/components/wallet-card";
import { WeekCard } from "@/components/week-home";
import { GoalCard } from "@/components/goal-card";
import { getMood, getMoodHistory } from "@/lib/coingecko";
import { direction, percent, shortAddress, usd, usdCompact } from "@/lib/format";
import { getCategories, getCoins, getGlobal, movers, type CoinRow } from "@/lib/markets";
import { getNews } from "@/lib/onchain";
import { getHotTraders, getIdeas, getPulse, getWhaleTrades } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { getView } from "@/lib/view";
import { SimpleHome } from "./simple-home";
import { PoweredBy } from "@/components/powered-by";

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const TILES: { href: string; label: string; note: string; icon: LucideIcon }[] = [
  { href: "/scan", label: "Scan a token", note: "A risk score and every check in plain words", icon: ScanLine },
  { href: "/pulse", label: "Pulse", note: "New pairs as they appear", icon: Activity },
  { href: "/launch", label: "Launchpad", note: "Pump.fun curve progress", icon: Rocket },
  { href: "/memes", label: "Memecoins", note: "Solana memes, pump.fun, AI", icon: Smile },
  { href: "/copy", label: "Copy trade", note: "Follow up to 10 wallets", icon: Copy },
  { href: "/pnl", label: "PnL calendar", note: "Profit day by day", icon: CalendarDays },
  { href: "/whales", label: "Whale trades", note: "Biggest buys and sells", icon: Fish },
  { href: "/ideas", label: "Trade ideas", note: "Rules you can read", icon: Lightbulb },
  { href: "/heatmap", label: "Heatmap", note: "Up and down at a glance", icon: Grid3x3 },
  { href: "/compare", label: "Compare", note: "Two tokens side by side", icon: Scale },
  { href: "/radar", label: "Risk radar", note: "Re-check your watchlist", icon: Radar },
  { href: "/smart", label: "Smart money", note: "What top wallets bought", icon: Radio },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-3 pb-10 lg:px-6">
      <Suspense fallback={<HomeLoading />}>
        <HomeByView />
      </Suspense>
    </main>
  );
}

/** A new visitor gets the simple view: one job, checking a token. The full view is the market terminal. Only the chosen one is built. */
async function HomeByView() {
  return (await getView()) === "full" ? <FullHome /> : <SimpleHome />;
}

function HomeLoading() {
  return (
    <div aria-label="Loading Home" className="flex flex-col gap-4 pt-2">
      <div className="skeleton h-8 w-3/4 max-w-[520px]" />
      <div className="skeleton h-4 w-2/3 max-w-[440px]" />
      <div className="skeleton h-48 w-full rounded-[14px]" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="skeleton h-24 w-full rounded-[14px]" />
        <div className="skeleton h-24 w-full rounded-[14px]" />
        <div className="skeleton h-24 w-full rounded-[14px]" />
      </div>
    </div>
  );
}

function FullHome() {
  return (
    <>
      <Suspense fallback={<div className="skeleton mb-3 h-11 w-full rounded-full" aria-label="Loading prices" />}>
        <Ticker />
      </Suspense>
      <Toc
        items={[
          { id: "wallet", label: "Wallet" },
          { id: "shortcuts", label: "Shortcuts" },
          { id: "market", label: "Market" },
          { id: "pulse", label: "New pairs" },
          { id: "majors", label: "This week" },
          { id: "sectors", label: "Sectors" },
          { id: "smart", label: "Smart money" },
          { id: "traders", label: "Hot traders" },
          { id: "whales", label: "Whale trades" },
          { id: "ideas", label: "Trade ideas" },
          { id: "news", label: "News" },
        ]}
      />

      <Onboarding />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-6">
        <StickySide className="contents lg:flex lg:flex-col lg:gap-4">
          <div className="order-1 flex flex-col gap-4">
            <div id="wallet">
              <WalletCard />
            </div>
            <WeekCard />
            <GoalCard />
            <HomeSlot id="mood">
              <Suspense fallback={<CardSkeleton label="Loading market mood" />}>
                <MoodCard />
              </Suspense>
            </HomeSlot>
            <HomeSlot id="shortcuts">
            <section id="shortcuts" aria-labelledby="shortcuts-title">
              <h2 id="shortcuts-title" className="mb-2 font-semibold">Shortcuts</h2>
              <ul className="grid grid-cols-2 gap-2">
                {TILES.map((t, i) => (
                  <li key={t.href} className="anim-in" style={{ "--i": i } as React.CSSProperties}>
                    <Link href={t.href} className="lift press flex min-h-16 items-center gap-3 rounded-card bg-card px-3 py-3">
                      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-raised">
                        <t.icon className="size-[18px] text-brand-text" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{t.label}</span>
                        <span className="line-clamp-2 block text-[13px] leading-snug text-muted">{t.note}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            </HomeSlot>
            <RecentTokens />
          </div>
          <div className="order-3 flex flex-col gap-4">
            <HomeSlot id="majors">
              <Suspense fallback={<CardSkeleton label="Loading the week" />}>
                <MajorsCard />
              </Suspense>
            </HomeSlot>
            <HomeSlot id="traders">
            <section id="traders" aria-labelledby="traders-title" className="rounded-card bg-card px-5 py-4">
              <h2 id="traders-title" className="flex items-center gap-2 font-semibold"><Users aria-hidden="true" className="size-[18px] text-muted" />Hot traders</h2>
              <p className="text-sm text-muted">Most volume in the busiest Solana pools right now.</p>
              <Suspense fallback={<div className="skeleton mt-3 h-48 w-full" aria-label="Loading traders" />}>
                <Traders />
              </Suspense>
              <Link href="/traders" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">See top traders</Link>
            </section>
            </HomeSlot>
            <HomeSlot id="smart">
              <Suspense fallback={<CardSkeleton label="Loading smart money" />}>
                <SmartCard />
              </Suspense>
            </HomeSlot>
          </div>
        </StickySide>

        <div className="order-2 flex min-w-0 flex-col gap-6 lg:order-none">
          <HomeSlot id="today">
            <Suspense fallback={<CardSkeleton label="Loading today" />}>
              <TodayCard />
            </Suspense>
          </HomeSlot>

          <HomeSlot id="market">
          <section id="market" aria-labelledby="market-title">
            <h2 id="market-title" className="mb-2 flex items-center gap-2 font-display text-xl font-bold tracking-tight"><Flame aria-hidden="true" className="size-5 text-caution" />Market</h2>
            <Suspense fallback={<div className="skeleton h-[520px] w-full rounded-[14px]" aria-label="Loading market" />}>
              <Market />
            </Suspense>
          </section>
          </HomeSlot>

          <HomeSlot id="pulse">
          <section id="pulse" aria-labelledby="pulse-title">
            <h2 id="pulse-title" className="mb-2 flex items-center gap-2 font-display text-xl font-bold tracking-tight"><Zap aria-hidden="true" className="size-5 text-caution" />New pairs</h2>
            <PulseBoard initial="new" limit={6} />
            <Link href="/pulse" className="flex min-h-11 items-center font-semibold text-brand-text">Open the full Pulse board</Link>
          </section>
          </HomeSlot>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
            <HomeSlot id="whales">
            <section id="whales" aria-labelledby="whales-title" className="rounded-card bg-card px-5 py-4">
              <h2 id="whales-title" className="flex items-center gap-2 font-semibold"><Fish aria-hidden="true" className="size-[18px] text-muted" />Whale trades</h2>
              <p className="text-sm text-muted">The biggest single trades in the busiest pools.</p>
              <Suspense fallback={<div className="skeleton mt-3 h-56 w-full" aria-label="Loading trades" />}>
                <Whales />
              </Suspense>
              <Link href="/whales" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">See all whale trades</Link>
            </section>
            </HomeSlot>
            <HomeSlot id="ideas">
            <section id="ideas" aria-labelledby="ideas-title" className="rounded-card bg-card px-5 py-4">
              <h2 id="ideas-title" className="flex items-center gap-2 font-semibold"><Lightbulb aria-hidden="true" className="size-[18px] text-muted" />Trade ideas</h2>
              <p className="text-sm text-muted">Tokens that pass a visible rule right now. Not advice.</p>
              <Suspense fallback={<div className="skeleton mt-3 h-56 w-full" aria-label="Loading ideas" />}>
                <Ideas />
              </Suspense>
              <Link href="/ideas" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">See every idea and its rule</Link>
            </section>
            </HomeSlot>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
            <HomeSlot id="money">
              <Suspense fallback={<CardSkeleton label="Loading market share" />}>
                <MoneyCard />
              </Suspense>
            </HomeSlot>
            <HomeSlot id="sectors">
              <Suspense fallback={<CardSkeleton label="Loading sectors" />}>
                <SectorsCard />
              </Suspense>
            </HomeSlot>
          </div>

          <HomeSlot id="news">
          <section id="news" aria-labelledby="news-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="news-title" className="flex items-center gap-2 font-semibold"><Newspaper aria-hidden="true" className="size-[18px] text-muted" />News</h2>
            <Suspense fallback={<div className="skeleton mt-3 h-48 w-full" aria-label="Loading news" />}>
              <News />
            </Suspense>
            <Link href="/news" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">Read all news</Link>
          </section>
          </HomeSlot>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted">
        <PoweredBy />
      </p>
      <HomeCustomize />
      </div>
    </>
  );
}

async function Ticker() {
  const [coins, global] = await Promise.all([getCoins(null, "market_cap_desc", 100).catch((): CoinRow[] => []), getGlobal().catch(() => null)]);
  const pick = ["bitcoin", "ethereum", "solana", "binancecoin", "ripple", "dogecoin", "cardano", "tron", "chainlink", "avalanche-2", "sui", "hyperliquid"].map((id) => coins.find((c) => c.id === id)).filter((c): c is CoinRow => Boolean(c));
  if (pick.length === 0 && !global) return null;
  const chips = (hidden: boolean) => (
    <ul aria-label={hidden ? undefined : "Prices now"} aria-hidden={hidden || undefined} className="flex shrink-0 gap-2 pr-2">
      {global && (
        <li>
          <Link href="/global" tabIndex={hidden ? -1 : undefined} className="flex min-h-11 items-center gap-2 rounded-full bg-card px-4 text-sm whitespace-nowrap">
            <span className="text-muted">All crypto</span>
            <span className="font-semibold">{usdCompact(global.marketCap)}</span>
            <span className={TONE[direction(global.change24h)]}>{percent(global.change24h)}</span>
          </Link>
        </li>
      )}
      {pick.map((c) => (
        <li key={c.id}>
          <Link href={c.href} tabIndex={hidden ? -1 : undefined} className="flex min-h-11 items-center gap-2 rounded-full bg-card px-4 text-sm whitespace-nowrap">
            <span className="font-semibold">{c.symbol}</span>
            <span>{usd(c.price)}</span>
            <span className={TONE[direction(c.h24)]}>{percent(c.h24)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="marquee-wrap mb-3 overflow-hidden">
      <div className="marquee flex w-max">
        {chips(false)}
        {chips(true)}
      </div>
    </div>
  );
}

const MOOD_LINES: { max: number; line: string }[] = [
  { max: 24, line: "Most people are selling. Prices are falling hard, so take your time." },
  { max: 44, line: "People are nervous. Prices are leaning down." },
  { max: 55, line: "The market is calm. No strong push either way." },
  { max: 75, line: "People are buying. Prices are leaning up." },
  { max: 100, line: "Most people are buying fast. Prices can turn quickly from here." },
];

async function MoodCard() {
  const [mood, history] = await Promise.all([getMood(), getMoodHistory()]);
  if (!mood) {
    return (
      <section className="rounded-card bg-card p-5">
        <h2 className="font-semibold">Market mood</h2>
        <p className="mt-1 text-muted">The mood reading is not available right now.</p>
      </section>
    );
  }
  const line = MOOD_LINES.find((m) => mood.value <= m.max)?.line ?? "";
  const tone = mood.value <= 44 ? "text-down" : mood.value >= 56 ? "text-up" : "text-muted";
  return (
    <section aria-labelledby="mood-title" className="rounded-card bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="mood-title" className="font-semibold">Market mood</h2>
        <p className={`font-semibold ${tone}`}>{mood.label}, {mood.value} of 100</p>
      </div>
      <div aria-hidden="true" className="relative mt-3 h-2 rounded-full bg-raised">
        <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-text" style={{ left: `${Math.min(98, Math.max(2, mood.value))}%` }} />
      </div>
      <p className="mt-3">{line}</p>
      {history.length > 2 && (
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-raised px-3 py-2">
          <Sparkline points={history} width={150} height={38} label={`Mood over the last ${history.length} days, from ${history[0]} to ${history[history.length - 1]}`} />
          <p className="text-[13px] text-muted">
            Last {history.length} days: low <span className="font-semibold text-text">{Math.min(...history)}</span>, high <span className="font-semibold text-text">{Math.max(...history)}</span>
          </p>
        </div>
      )}
      <p className="mt-2 text-sm text-muted">Fear and Greed index by alternative.me</p>
    </section>
  );
}

/** The day in three sentences, put together from the numbers. Nothing here is an opinion or a forecast. */
async function TodayCard() {
  const none = (): CoinRow[] => [];
  const [global, mood, top, trending] = await Promise.all([getGlobal().catch(() => null), getMood().catch(() => null), getCoins(null, "market_cap_desc", 100).catch(none), getPulse("trending").catch(() => [])]);
  const lines: string[] = [];
  if (global?.marketCap != null && global.change24h != null) {
    lines.push(
      `All crypto is worth ${usdCompact(global.marketCap)}, ${Math.abs(global.change24h) < 0.05 ? "flat" : `${global.change24h > 0 ? "up" : "down"} ${Math.abs(global.change24h).toFixed(1)}%`} in 24 hours${mood ? `, and the mood reads ${mood.label.toLowerCase()} at ${mood.value} of 100` : ""}.`,
    );
  }
  const moved = top.filter((c) => c.h24 != null);
  if (moved.length > 10) {
    const best = moved.reduce((a, c) => ((c.h24 ?? 0) > (a.h24 ?? 0) ? c : a));
    const worst = moved.reduce((a, c) => ((c.h24 ?? 0) < (a.h24 ?? 0) ? c : a));
    const up = moved.filter((c) => (c.h24 ?? 0) > 0).length;
    lines.push(`${up} of the ${moved.length} biggest coins are up. ${best.symbol} moved most upward at ${percent(best.h24)}, ${worst.symbol} most downward at ${percent(worst.h24)}.`);
  }
  const lead = trending[0];
  if (lead) lines.push(`On Solana, ${lead.symbol} is trading most right now, ${lead.h24 == null ? "with no 24 hour change on record" : `${lead.h24 >= 0 ? "up" : "down"} ${Math.abs(lead.h24).toFixed(1)}% in 24 hours`}, with ${usdCompact(lead.liquidity)} in its pool.`);
  if (lines.length === 0) return null;
  return (
    <section id="today" aria-labelledby="today-title" className="rounded-card bg-card p-5">
      <h2 id="today-title" className="flex items-center gap-2 font-semibold"><Sunrise aria-hidden="true" className="size-[18px] text-caution" />Today in three lines</h2>
      <ol className="mt-2 space-y-1.5">
        {lines.map((line, i) => (
          <li key={i} className="anim-in flex gap-3" style={{ "--i": i } as React.CSSProperties}>
            <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-raised text-[12px] font-bold">{i + 1}</span>
            <span>{line}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[13px] text-muted">Written from the numbers, not by a person or a model. <PoweredBy /> Mood by alternative.me.</p>
    </section>
  );
}

/** Bitcoin, Ethereum and Solana over the last 7 days, each with a small chart. */
async function MajorsCard() {
  const coins = await getCoins(null, "market_cap_desc", 100).catch((): CoinRow[] => []);
  const rows = ["bitcoin", "ethereum", "solana", "binancecoin"].map((id) => coins.find((c) => c.id === id)).filter((c): c is CoinRow => Boolean(c));
  if (rows.length === 0) return null;
  return (
    <section id="majors" aria-labelledby="majors-title" className="rounded-card bg-card px-5 py-4">
      <h2 id="majors-title" className="flex items-center gap-2 font-semibold"><ChartLine aria-hidden="true" className="size-[18px] text-muted" />The big coins this week</h2>
      <ul className="mt-1">
        {rows.map((c) => (
          <li key={c.id} className="border-b border-line last:border-b-0">
            <Link href={c.href} className="flex min-h-14 items-center gap-3 py-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {c.image ? <img src={c.image} alt="" width={28} height={28} loading="lazy" className="size-7 shrink-0 rounded-full" /> : <span className="size-7 shrink-0 rounded-full bg-raised" />}
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{c.symbol}</span>
                <span className="block text-[13px] text-muted">{usd(c.price)}</span>
              </span>
              {c.spark && <Sparkline points={c.spark} width={96} height={34} label={`${c.name} price over 7 days`} />}
              <span className={`w-[72px] shrink-0 text-right text-sm whitespace-nowrap ${TONE[direction(c.d7)]}`}>
                {percent(c.d7)}
                <span className="block text-[11px] text-muted">7 days</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How the whole market's value is split between the biggest coins and everything else. */
async function MoneyCard() {
  const global = await getGlobal().catch(() => null);
  if (!global || global.dominance.length === 0) return null;
  const lead = global.dominance.slice(0, 4);
  const rest = Math.max(0, 100 - lead.reduce((sum, d) => sum + d.pct, 0));
  return (
    <section aria-labelledby="money-title" className="rounded-card bg-card px-5 py-4">
      <h2 id="money-title" className="flex items-center gap-2 font-semibold"><ChartPie aria-hidden="true" className="size-[18px] text-muted" />Where the money sits</h2>
      <p className="mb-3 text-sm text-muted">
        All crypto is worth <span className="font-semibold text-text">{usdCompact(global.marketCap)}</span>, <span className={TONE[direction(global.change24h)]}>{percent(global.change24h)}</span> in 24 hours.
      </p>
      <ShareBar parts={[...lead.map((d) => ({ name: d.symbol, pct: d.pct })), { name: "Others", pct: rest }]} label="Share of the total crypto market value by coin" />
      <ul className="mt-3 text-sm">
        {[...lead.map((d) => ({ name: d.symbol, pct: d.pct })), { name: "Everything else", pct: rest }].map((d) => (
          <li key={d.name} className="flex min-h-9 items-center justify-between gap-3 border-b border-line last:border-b-0">
            <span className="font-semibold">{d.name}</span>
            <span className="text-muted">
              {global.marketCap != null ? usdCompact((global.marketCap * d.pct) / 100) : ""} <span className="ml-2 inline-block w-12 text-right text-text">{d.pct.toFixed(1)}%</span>
            </span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-raised px-3 py-2">
          <dt className="text-[12px] text-muted">Traded in 24 hours</dt>
          <dd className="font-semibold">{usdCompact(global.volume)}</dd>
        </div>
        <div className="rounded-xl bg-raised px-3 py-2">
          <dt className="text-[12px] text-muted">Coins tracked</dt>
          <dd className="font-semibold">{global.coins?.toLocaleString("en-US") ?? "No data"}</dd>
        </div>
      </dl>
      <Link href="/global" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">Open global stats</Link>
    </section>
  );
}

/** The themes of the market that moved most in 24 hours, up and down, among those worth a billion or more. */
async function SectorsCard() {
  const all = await getCategories().catch(() => []);
  const big = all.filter((c) => (c.marketCap ?? 0) >= 1_000_000_000 && c.change24h != null);
  if (big.length < 6) return null;
  const sorted = [...big].sort((a, b) => (b.change24h ?? 0) - (a.change24h ?? 0));
  const rows = [...sorted.slice(0, 4), ...sorted.slice(-4)];
  const peak = Math.max(...rows.map((c) => Math.abs(c.change24h ?? 0)), 0.01);
  return (
    <section id="sectors" aria-labelledby="sectors-title" className="rounded-card bg-card px-5 py-4">
      <h2 id="sectors-title" className="flex items-center gap-2 font-semibold"><Layers aria-hidden="true" className="size-[18px] text-muted" />Sectors moving today</h2>
      <p className="text-sm text-muted">The four themes up most and the four down most in 24 hours.</p>
      <ul className="mt-2">
        {rows.map((c, i) => (
          <li key={c.id} className="anim-in" style={{ "--i": i } as React.CSSProperties}>
            <Link href={`/category/${c.id}`} className="block py-1.5">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-semibold">{c.name}</span>
                <span className={`shrink-0 whitespace-nowrap ${TONE[direction(c.change24h)]}`}>{percent(c.change24h)}</span>
              </span>
              <span className="mt-1 block">
                <SignedBar value={c.change24h ?? 0} peak={peak} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/categories" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">See every category</Link>
    </section>
  );
}

async function Market() {
  const none = (): CoinRow[] => [];
  const [top, solana, memes] = await Promise.all([
    getCoins(null, "market_cap_desc", 100).catch(none),
    getCoins("solana-ecosystem", "market_cap_desc", 50).catch(none),
    getCoins("solana-meme-coins", "market_cap_desc", 100).catch(none),
  ]);
  // Home shows eight rows a tab, so only those eight are sent to the browser. The whole lists are on Markets.
  const SHOWN = 8;
  const tabs: CoinTab[] = [
    { id: "spot", label: "Spot", note: "The biggest coins by market cap.", rows: top.slice(0, SHOWN) },
    { id: "solana", label: "Solana", note: "The biggest coins that live on Solana.", rows: solana.slice(0, SHOWN) },
    { id: "memes", label: "Memecoins", note: "The biggest memecoins on Solana.", rows: memes.slice(0, SHOWN) },
    { id: "gainers", label: "Gainers", note: "Biggest 24 hour rises among the top 100.", rows: movers(top, "up").slice(0, SHOWN) },
    { id: "losers", label: "Losers", note: "Biggest 24 hour falls among the top 100.", rows: movers(top, "down").slice(0, SHOWN) },
  ];
  if (tabs.every((t) => t.rows.length === 0)) return <DidNotLoad className="rounded-card bg-card p-5">Market data did not load.</DidNotLoad>;
  return <CoinTable tabs={tabs} limit={SHOWN} moreHref="/markets" />;
}

async function Traders() {
  const rows = (await getHotTraders().catch(() => [])).filter((t) => !t.busy).slice(0, 5);
  if (rows.length === 0) return <p className="py-3 text-muted">No active traders to show right now.</p>;
  return (
    <ul className="mt-1">
      {rows.map((t) => (
        <li key={t.wallet} className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
          <WalletAvatar address={t.wallet} size={32} />
          <Link href={`/w/${t.wallet}`} className="min-w-0 flex-1">
            <span className="block font-mono text-sm">{shortAddress(t.wallet)}</span>
            <span className="block truncate text-[12px] text-muted">{usdCompact(t.volumeUsd)} in {t.trades} trades: {t.tokens.slice(0, 2).join(", ")}</span>
          </Link>
          <FollowButton address={t.wallet} small />
        </li>
      ))}
    </ul>
  );
}

async function Whales() {
  const trades = await getWhaleTrades().catch(() => []);
  if (trades.length === 0) return <p className="py-3 text-muted">No trade above $1,000 in the busiest pools right now.</p>;
  return <TradeList trades={trades.slice(0, 5)} showWallet />;
}

async function Ideas() {
  const ideas = await getIdeas().catch(() => []);
  const rows = ideas.flatMap((idea) => idea.rows.slice(0, 2).map((r) => ({ ...r, title: idea.title }))).slice(0, 5);
  if (rows.length === 0) return <p className="py-3 text-muted">No token passes the rules right now.</p>;
  return (
    <ul className="mt-1">
      {rows.map((r) => (
        <li key={`${r.title}-${r.address}`} className="border-b border-line last:border-b-0">
          <Link href={`/t/${r.address}`} className="block py-2.5">
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate font-semibold">{r.symbol}</span>
              <span className={`shrink-0 text-sm ${TONE[direction(r.h24)]}`}>{percent(r.h24)}</span>
            </span>
            <span className="block text-[13px] text-muted">{r.title}: {r.why}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function News() {
  const items = (await getNews()).slice(0, 5);
  if (items.length === 0) return <DidNotLoad className="py-3 text-muted">News did not load.</DidNotLoad>;
  return (
    <ul className="mt-1">
      {items.map((item) => (
        <li key={item.url} className="border-b border-line last:border-b-0">
          <a href={item.url} target="_blank" rel="noopener" className="block py-2.5">
            <span className="block font-semibold">{item.title}</span>
            <span className="block text-[13px] text-muted">{item.source}, {item.postedAt.slice(0, 10)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function CardSkeleton({ label }: { label: string }) {
  return (
    <div aria-label={label} className="rounded-card bg-card p-5">
      <div className="skeleton h-6 w-2/3" />
      <div className="skeleton mt-3 h-4 w-full" />
      <div className="skeleton mt-3 h-4 w-3/4" />
    </div>
  );
}
