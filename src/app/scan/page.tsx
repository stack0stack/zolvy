import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { QuickBuy } from "@/components/quick-buy";
import { BAND_TONE, Mark } from "@/components/risk";
import { RecentTokens } from "@/components/small";
import { TokenSearch } from "@/components/token-search";
import { CHECK_INFO, GROUPS, type RiskBand } from "@/lib/checks";
import { exitLevel } from "@/lib/exit";
import { direction, percent, usd, usdCompact } from "@/lib/format";
import { getPulse } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Check a Solana token before you buy",
  description: "Type a name, paste a Solana token address or scan a QR code. Zolvy gives one answer, a risk score from 0 to 100 and every check behind it in plain words.",
};

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const ANSWERS = [
  { label: "Clear", tone: "text-up", status: "ok" as const, text: "No problems were found. Prices can still fall." },
  { label: "Slow down", tone: "text-caution", status: "warn" as const, text: "Something needs a second look before you put money in." },
  { label: "Walk away", tone: "text-down", status: "bad" as const, text: "A serious problem was found, or it would be hard to sell again." },
];
const BANDS: { band: RiskBand; range: string }[] = [
  { band: "Low", range: "0 to 11" },
  { band: "Moderate", range: "12 to 34" },
  { band: "High", range: "35 to 64" },
  { band: "Severe", range: "65 to 100" },
];

export default function Page() {
  const total = Object.keys(CHECK_INFO).length;
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Check a token before you buy</h1>
      <p className="mt-2 mb-4 max-w-[70ch] text-muted">Type a name or paste the address someone sent you. You get one answer, a risk score from 0 to 100, and every check behind it.</p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <Suspense fallback={<div className="skeleton h-48 w-full rounded-[14px]" aria-label="Loading search" />}>
            <TokenSearch />
          </Suspense>
          <RecentTokens />
          <section aria-labelledby="try-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="try-title" className="font-semibold">Try one: trading most on Solana right now</h2>
            <p className="text-sm text-muted">Tap a token to read its checks. The bars show how easy it would be to sell again.</p>
            <Suspense fallback={<div className="skeleton mt-3 h-80 w-full" aria-label="Loading tokens" />}>
              <Trending />
            </Suspense>
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <section aria-labelledby="read-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="read-title" className="font-semibold">How to read the answer</h2>
            <ul className="mt-1">
              {ANSWERS.map((a) => (
                <li key={a.label} className="flex gap-3 border-b border-line py-2.5 last:border-b-0">
                  <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full bg-raised font-bold ${a.tone}`}><Mark status={a.status} /></span>
                  <p>
                    <span className={`font-semibold ${a.tone}`}>{a.label}</span>
                    <span className="block text-sm text-muted">{a.text}</span>
                  </p>
                </li>
              ))}
            </ul>
            <h3 className="mt-3 text-sm font-semibold">Risk score</h3>
            <dl className="mt-1 grid grid-cols-4 gap-1.5 text-center">
              {BANDS.map((b) => (
                <div key={b.band} className="rounded-xl bg-raised px-1 py-2">
                  <dt className={`text-sm font-semibold ${BAND_TONE[b.band]}`}>{b.band}</dt>
                  <dd className="text-[12px] text-muted">{b.range}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[13px] text-muted">Higher means more was found to worry about. The score cannot see what the data does not show.</p>
          </section>

          <section aria-labelledby="what-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="what-title" className="font-semibold">The {total} checks</h2>
            <p className="text-sm text-muted">Each one comes with why it matters, how it is judged and what you can do.</p>
            {GROUPS.map((g) => (
              <div key={g.id} className="mt-3">
                <h3 className="text-sm font-semibold">{g.title}</h3>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {Object.values(CHECK_INFO)
                    .filter((c) => c.group === g.id)
                    .map((c) => (
                      <li key={c.title} className="rounded-full bg-raised px-2.5 py-1 text-[13px]">
                        {c.title}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
            <Link href="/learn" className="mt-3 flex min-h-11 items-center font-semibold text-brand-text">
              What do these words mean?
            </Link>
          </section>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Checks describe what was found. They are not advice.</p>
    </main>
  );
}

async function Trending() {
  const rows = await getPulse("trending").catch(() => null);
  if (!rows) return <DidNotLoad className="py-4">This list did not load.</DidNotLoad>;
  return (
    <ul className="mt-1">
      {rows.slice(0, 10).map((r, i) => {
        const exit = exitLevel(r.liquidity);
        return (
          <li key={r.address} className="anim-in flex items-center gap-3 border-b border-line py-2 last:border-b-0" style={{ "--i": i } as React.CSSProperties}>
            <Link href={`/t/${r.address}`} className="flex min-w-0 flex-1 items-center gap-3">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-sm font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.image ? <img src={r.image} alt="" width={36} height={36} loading="lazy" className="size-9 object-cover" /> : r.symbol.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{r.symbol}</span>
                <span className="flex items-center gap-1.5 truncate text-[12px] text-muted">
                  {exit && (
                    <span aria-hidden="true" className="inline-flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <i key={n} className={`h-2.5 w-[3px] rounded-sm bg-current ${n <= exit.notches ? "" : "opacity-25"}`} />
                      ))}
                    </span>
                  )}
                  {exit?.label ?? "No pool data"}, pool {usdCompact(r.liquidity)}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-semibold">{usd(r.price)}</span>
                <span className={`block text-[12px] whitespace-nowrap ${TONE[direction(r.h24)]}`}>{percent(r.h24)}</span>
              </span>
            </Link>
            <QuickBuy address={r.address} symbol={r.symbol} />
          </li>
        );
      })}
    </ul>
  );
}
