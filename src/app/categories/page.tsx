import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { direction, percent, usdCompact } from "@/lib/format";
import { getCategories } from "@/lib/markets";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Crypto categories by market cap",
  description: "Every corner of the crypto market, from layer 1 chains to memecoins and AI, with market cap, 24 hour change and volume.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Categories</h1>
      <p className="mt-1 mb-3 max-w-[72ch] text-muted">The market sorted into themes. Open one to see its coins.</p>
      <Suspense fallback={<div className="skeleton h-[640px] w-full rounded-[14px]" aria-label="Loading categories" />}>
        <List />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /></p>
    </main>
  );
}

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;

async function List() {
  const rows = await getCategories().catch(() => null);
  if (!rows) return <DidNotLoad className="rounded-card bg-card p-5">Categories did not load.</DidNotLoad>;
  const top = rows.filter((c) => c.marketCap != null).slice(0, 10);
  const peak = Math.max(1, ...top.map((c) => c.marketCap ?? 0));
  const rising = rows.filter((c) => (c.change24h ?? 0) > 0).length;
  return (
    <>
    <section aria-labelledby="themes-title" className="mb-4 rounded-card bg-card px-5 py-4">
      <h2 id="themes-title" className="font-semibold">The ten biggest themes, compared</h2>
      <p className="text-sm text-muted">
        Bar length is market cap. {rising} of {rows.length} categories are up in 24 hours.
      </p>
      <ul className="mt-3 grid gap-x-8 gap-y-2 md:grid-cols-2">
        {top.map((c, i) => (
          <li key={c.id} className="anim-in" style={{ "--i": i } as React.CSSProperties}>
            <Link href={`/category/${c.id}`} className="block">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-semibold">{c.name}</span>
                <span className="shrink-0 whitespace-nowrap">
                  {usdCompact(c.marketCap)} <span className={`ml-1 ${TONE[direction(c.change24h)]}`}>{percent(c.change24h)}</span>
                </span>
              </span>
              <span aria-hidden="true" className="mt-1 block h-2 overflow-hidden rounded-full bg-raised">
                <i className={`grow-x block h-full rounded-full ${(c.change24h ?? 0) >= 0 ? "bg-up" : "bg-down"}`} style={{ width: `${Math.max(2, ((c.marketCap ?? 0) / peak) * 100)}%` }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
    <div className="relative overflow-x-auto rounded-card bg-card">
      <table className="w-full min-w-[320px] text-sm">
        <thead>
          <tr className="text-[12px] text-muted">
            <th scope="col" className="py-2 pr-2 pl-4 text-left font-medium">Category</th>
            <th scope="col" className="px-2 py-2 text-right font-medium">Market cap</th>
            <th scope="col" className="px-2 py-2 text-right font-medium">24h</th>
            <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">Volume 24h</th>
            <th scope="col" className="hidden py-2 pr-4 pl-2 text-right font-medium md:table-cell">Biggest coins</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className="border-t border-line">
              <td className="py-1 pr-2 pl-4">
                <Link href={`/category/${c.id}`} className="flex min-h-11 items-center font-semibold">{c.name}</Link>
              </td>
              <td className="px-2 py-2 text-right">{usdCompact(c.marketCap)}</td>
              <td className={`px-2 py-2 text-right ${TONE[direction(c.change24h)]}`}>{percent(c.change24h)}</td>
              <td className="hidden px-2 py-2 text-right sm:table-cell">{usdCompact(c.volume)}</td>
              <td className="hidden py-2 pr-4 pl-2 md:table-cell">
                <span className="flex justify-end gap-1">
                  {c.icons.map((src) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={src} src={src} alt="" width={22} height={22} loading="lazy" className="size-[22px] rounded-full bg-raised" />
                  ))}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
