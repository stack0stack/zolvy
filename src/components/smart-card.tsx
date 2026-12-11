import { connection } from "next/server";
import { Radio } from "lucide-react";
import Link from "next/link";
import { usdCompact } from "@/lib/format";
import { getSmartMoney } from "@/lib/traders";

/** What the wallets from Top traders bought in the last 24 hours, most wallets first. Used on Home and Monitor. */
export async function SmartCard({ rows = 5 }: { rows?: number }) {
  // Many CoinGecko calls behind this, so it is read when someone opens the page, never during the build.
  await connection();
  const smart = await getSmartMoney().catch(() => null);
  if (!smart || smart.buys.length === 0) return null;
  return (
    <section id="smart" aria-labelledby="smart-title" className="rounded-card bg-card px-5 py-4">
      <h2 id="smart-title" className="flex items-center gap-2 font-semibold">
        <Radio aria-hidden="true" className="size-[18px] text-brand-text" />
        Top wallets are buying
      </h2>
      <p className="text-sm text-muted">
        Bought in the last {smart.hours} hours by the {smart.watched.length} wallets on Smart money.
      </p>
      <ul className="mt-1">
        {smart.buys.slice(0, rows).map((b, i) => (
          <li key={b.token} className="anim-in border-b border-line last:border-b-0" style={{ "--i": i } as React.CSSProperties}>
            <Link href={`/t/${b.token}`} className="flex min-h-12 items-center gap-3 py-1.5">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-[13px] font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {b.image ? <img src={b.image} alt="" width={32} height={32} loading="lazy" className="size-8 object-cover" /> : b.symbol.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{b.symbol}</span>
                <span className="block truncate text-[12px] text-muted">
                  {b.buyers.length} {b.buyers.length === 1 ? "wallet" : "wallets"}
                  {b.sellers > 0 ? ` · ${b.sellers} already sold` : ""}
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-up">{usdCompact(b.boughtUsd)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/smart" className="mt-1 flex min-h-11 items-center font-semibold text-brand-text">
        Open Smart money
      </Link>
    </section>
  );
}
