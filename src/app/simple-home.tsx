// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { Bell, Download, MessageCircleQuestion, PlugZap, ShieldCheck, Star, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { DidNotLoad } from "@/components/did-not-load";
import { FullViewCard } from "@/components/mode";
import { RecentTokens } from "@/components/small";
import { TokenSearch } from "@/components/token-search";
import { WalletCard } from "@/components/wallet-card";
import { WeekCard } from "@/components/week-home";
import { GoalCard } from "@/components/goal-card";
import type { Verdict } from "@/lib/checks";
import { usd } from "@/lib/format";
import { getTrendingChecks } from "@/lib/samples";
import { PoweredBy } from "@/components/powered-by";
import { LEVEL_STATUS, Mark } from "@/components/risk";

const ANSWERS = [
  { label: "Clear", tone: "text-up", status: "ok" as const, text: "No problems were found. Prices can still fall." },
  { label: "Slow down", tone: "text-caution", status: "warn" as const, text: "Something needs a second look before you put money in." },
  { label: "Walk away", tone: "text-down", status: "bad" as const, text: "A serious problem was found, or it would be hard to sell again." },
];
const ASK = ["What is trending on Solana that passes the checks?", "How much BONK do I get for $20?", "How much SOL is 50 euros?"];
const LEVEL: Record<Verdict["level"], { tone: string }> = {
  clear: { tone: "text-up" },
  slow: { tone: "text-caution" },
  walk: { tone: "text-down" },
};
const NEXT: { icon: LucideIcon; title: string; text: string; href: string; link: string }[] = [
  { icon: Wallet, title: "Buy with your own wallet", text: "The swap is checked with a dry run first, then you sign it yourself. Zolvy never holds your money.", href: "/profile", link: "Add a wallet" },
  { icon: Star, title: "Watch it", text: "A watched token is checked again while Zolvy is open, and you are told when its answer changes.", href: "/watchlist", link: "Open the watchlist" },
  { icon: Bell, title: "Set an alert", text: "Be told when the price reaches a level, or when the money in its pool drops.", href: "/alerts", link: "Open alerts" },
];

/**
 * Home in the simple view. One job: check a token before buying it. Under the box are live
 * examples of the answer, the reader's wallet in dollars, and the three things to do with an answer.
 */
export function SimpleHome() {
  return (
    <div className="flex flex-col gap-4 pt-2">
      <header>
        <p className="flex items-center gap-2 text-sm font-semibold text-brand-text">
          <ShieldCheck aria-hidden="true" className="size-4" />
          Before you buy
        </p>
        <h1 className="mt-1 font-display text-[26px] leading-tight font-bold tracking-tight lg:text-[34px]">Check a Solana token before you buy it</h1>
        <p className="mt-2 max-w-[62ch] text-muted">Type a name or paste the address someone sent you. You get one answer in plain words, a risk score from 0 to 100, and the reasons behind it.</p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <Suspense fallback={<div className="skeleton h-48 w-full rounded-[14px]" aria-label="Loading search" />}>
            <TokenSearch />
          </Suspense>

          <section aria-labelledby="ask-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="ask-title" className="flex items-center gap-2 font-semibold">
              <MessageCircleQuestion aria-hidden="true" className="size-[18px] text-brand-text" />
              Or ask in your own words
            </h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {ASK.map((q) => (
                <li key={q}>
                  <Link href={`/ask?q=${encodeURIComponent(q)}`} className="press flex min-h-11 items-center rounded-full bg-raised px-4 text-sm font-semibold">
                    {q}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="answers-title">
            <h2 id="answers-title" className="sr-only">The three answers</h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {ANSWERS.map((a) => (
                <li key={a.label} className="min-w-0 rounded-card bg-card p-4">
                  <p className={`flex items-center gap-2 font-semibold ${a.tone}`}>
                    <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-raised font-bold"><Mark status={a.status} /></span>
                    {a.label}
                  </p>
                  <p className="mt-1.5 text-sm text-muted">{a.text}</p>
                </li>
              ))}
            </ul>
          </section>

          <RecentTokens />

          <section aria-labelledby="live-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="live-title" className="font-semibold">Trading most on Solana today, already checked</h2>
            <p className="text-sm text-muted">Real answers from a moment ago. Tap one to read every check behind it.</p>
            <Suspense fallback={<div className="skeleton mt-3 h-96 w-full" aria-label="Loading checked tokens" />}>
              <Checked />
            </Suspense>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <WalletCard heading="h2" />
          <WeekCard />
          <GoalCard />
          <section aria-labelledby="next-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="next-title" className="font-semibold">What you can do with an answer</h2>
            <ul className="mt-1">
              {NEXT.map((n) => (
                <li key={n.title} className="flex gap-3 border-b border-line py-3 last:border-b-0">
                  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-raised">
                    <n.icon className="size-[18px] text-brand-text" />
                  </span>
                  <p className="min-w-0">
                    <span className="block font-semibold">{n.title}</span>
                    <span className="block text-sm text-muted">{n.text}</span>
                    <Link href={n.href} className="mt-1 inline-flex min-h-9 items-center text-sm font-semibold text-brand-text underline underline-offset-2">{n.link}</Link>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section aria-labelledby="ext-title" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card bg-card p-5">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-raised">
          <PlugZap className="size-5 text-brand-text" />
        </span>
        <span className="min-w-[200px] flex-1">
          <span id="ext-title" className="block font-semibold">Get the answer next to every token you see</span>
          <span className="block text-sm text-muted">Zolvy Check for Chrome, Edge and Brave puts a small button with Clear, Slow down or Walk away next to token addresses on X, pump.fun and every other site.</span>
        </span>
        <span className="flex flex-wrap gap-2">
          <a href="/zolvy-check.zip" download className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-white">
            <Download aria-hidden="true" className="size-4" />
            Download
          </a>
          <Link href="/extension" className="press inline-flex min-h-11 items-center rounded-full bg-raised px-4 text-sm font-semibold">How it works</Link>
        </span>
      </section>

      <FullViewCard>The full view adds live boards of new tokens, top traders, copy trading, charts of the whole market and 24 more pages.</FullViewCard>

      <p className="text-sm text-muted">
        <PoweredBy /> An answer describes what was found. It is not advice.
      </p>
    </div>
  );
}

/** The tokens trading most right now with the answer each one gets, worst first. */
async function Checked() {
  const rows = await getTrendingChecks().catch(() => null);
  if (!rows || rows.length === 0) return <DidNotLoad className="py-4">These checks did not load.</DidNotLoad>;
  return (
    <ul className="mt-1">
      {rows.map((t, i) => (
        <li key={t.address} className="anim-in border-b border-line last:border-b-0" style={{ "--i": i } as React.CSSProperties}>
          <Link href={`/t/${t.address}`} className="flex items-center gap-3 py-2.5">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-sm font-semibold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.image ? <img src={t.image} alt="" width={36} height={36} loading="lazy" className="size-9 object-cover" /> : t.symbol.slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold">{t.symbol}</span>
                <span className={`text-sm font-semibold whitespace-nowrap ${LEVEL[t.verdict.level].tone}`}>
                  <Mark status={LEVEL_STATUS[t.verdict.level]} /> {t.verdict.label}
                </span>
              </span>
              <span className="block text-[13px] text-muted">{t.flagged[0]?.text ?? t.verdict.summary}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-sm font-semibold whitespace-nowrap">Risk {t.verdict.score}</span>
              <span className="block text-[12px] whitespace-nowrap text-muted">{usd(t.price)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
