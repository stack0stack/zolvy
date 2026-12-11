import Link from "next/link";
import { Suspense } from "react";
import { QuickBuy } from "@/components/quick-buy";
import { exitLevel } from "@/lib/exit";
import { direction, percent, usd, usdCompact } from "@/lib/format";
import { getDexes } from "@/lib/markets";
import { getDexPools } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

type Props = PageProps<"/dex/[id]">;
const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;

export default function Page({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <Link href="/global#dexes" className="flex min-h-11 items-center font-semibold text-brand-text">All Solana exchanges</Link>
      <Suspense fallback={<div className="skeleton h-[560px] w-full rounded-[14px]" aria-label="Loading pools" />}>
        <Pools params={params} />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /></p>
    </main>
  );
}

async function Pools({ params }: { params: Props["params"] }) {
  const { id } = await params;
  if (!/^[a-z0-9-]{1,60}$/.test(id)) return <p className="rounded-card bg-card p-5">That exchange does not exist.</p>;
  const [rows, dexes] = await Promise.all([getDexPools(id).catch(() => null), getDexes().catch(() => [])]);
  const name = dexes.find((d) => d.id === id)?.name ?? id;
  if (!rows) return <DidNotLoad className="rounded-card bg-card p-5">Pools did not load.</DidNotLoad>;
  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight">{name}</h1>
      <p className="mt-1 mb-3 text-muted">The busiest pools on {name} right now.</p>
      {rows.length === 0 && <p className="rounded-card bg-card p-5 text-muted">No pool data for this exchange right now.</p>}
      {rows.length > 0 && (
        <div className="relative overflow-x-auto rounded-card bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[12px] text-muted">
                <th scope="col" className="py-2 pr-2 pl-4 font-medium">Token</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Price</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">24h</th>
                <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">Pool money</th>
                <th scope="col" className="hidden px-2 py-2 text-right font-medium md:table-cell">Traded 24h</th>
                <th scope="col" aria-label="Buy" className="py-2 pr-3 pl-2 text-right font-medium" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.address} className="anim-in border-t border-line" style={{ "--i": i } as React.CSSProperties}>
                  <td className="py-1.5 pr-2 pl-4">
                    <Link href={`/t/${r.address}`} className="flex min-h-11 flex-col justify-center">
                      <span className="max-w-[140px] truncate font-semibold">{r.symbol}</span>
                      <span className="text-[12px] text-muted">{exitLevel(r.liquidity)?.label ?? "No pool data"}</span>
                    </Link>
                  </td>
                  <td className="px-2 py-2 text-right font-semibold whitespace-nowrap">{usd(r.price)}</td>
                  <td className={`px-2 py-2 text-right whitespace-nowrap ${TONE[direction(r.h24)]}`}>{percent(r.h24)}</td>
                  <td className="hidden px-2 py-2 text-right whitespace-nowrap sm:table-cell">{usdCompact(r.liquidity)}</td>
                  <td className="hidden px-2 py-2 text-right whitespace-nowrap md:table-cell">{usdCompact(r.volume24h)}</td>
                  <td className="py-1 pr-3 pl-2 text-right"><QuickBuy address={r.address} symbol={r.symbol} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
