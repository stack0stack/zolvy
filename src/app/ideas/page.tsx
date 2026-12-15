import { connection } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exitLevel } from "@/lib/exit";
import { direction, percent, usd, usdCompact } from "@/lib/format";
import { getIdeas } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Trade ideas from live Solana data",
  description: "Tokens that pass simple, visible rules right now: more buyers than sellers, volume picking up, rising on every clock, a dip with buyers coming back, a deep pool, the most wallets trading.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Trade ideas</h1>
      <p className="mt-1 mb-4 max-w-[70ch] text-muted">Each list is one rule applied to live pool data. The rule and the numbers are shown, so you can judge it yourself. These are not advice.</p>
      <Suspense fallback={<div className="skeleton h-96 w-full rounded-[14px]" aria-label="Loading ideas" />}>
        <Ideas />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Lists refresh about every 30 seconds.</p>
    </main>
  );
}

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;

async function Ideas() {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const ideas = await getIdeas().catch(() => null);
  if (!ideas) return <DidNotLoad className="rounded-card bg-card p-5">Ideas did not load.</DidNotLoad>;
  return (
    <div className="gap-4 md:columns-2 xl:columns-3">
      {ideas.map((idea) => (
        <section key={idea.id} aria-labelledby={`idea-${idea.id}`} className="mb-4 break-inside-avoid rounded-card bg-card px-5 py-4">
          {/* avoid-ai-design-ignore: SD5 (the count of tokens that pass the rule) */}
          <h2 id={`idea-${idea.id}`} className="flex items-center justify-between gap-2 font-semibold">
            {idea.title}
            <span className="rounded-full bg-raised px-2 py-0.5 text-[13px]">{idea.rows.length}</span>
          </h2>
          <p className="text-sm text-muted">Rule: {idea.rule}</p>
          {idea.rows.length === 0 && <p className="py-4 text-muted">No token passes this rule right now.</p>}
          <ul className="mt-1">
            {idea.rows.map((r) => {
              const exit = exitLevel(r.liquidity);
              return (
                <li key={r.address} className="border-b border-line last:border-b-0">
                  <Link href={`/t/${r.address}`} className="block py-3">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-semibold">{r.symbol}</span>
                      <span className="shrink-0 text-right font-semibold">
                        {usd(r.price)} <span className={`ml-1 text-[13px] font-normal ${TONE[direction(r.h24)]}`}>{percent(r.h24)}</span>
                      </span>
                    </span>
                    <span className="block text-[13px]">{r.why}</span>
                    <span className="block text-[13px] text-muted">
                      Pool money {usdCompact(r.liquidity)}
                      {exit ? `, ${exit.label.toLowerCase()}` : ""}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
