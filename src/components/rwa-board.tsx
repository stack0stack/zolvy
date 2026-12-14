import Link from "next/link";
import { exitLevel } from "@/lib/exit";
import { usd, usdCompact } from "@/lib/format";
import type { RefRow, RwaBoard } from "@/lib/rwa";
import { Logo } from "./token-input";

function Gap({ pct }: { pct: number | null }) {
  if (pct == null) return <span className="text-muted">No reference</span>;
  const abs = Math.abs(pct);
  if (abs < 0.5) return <span className="text-muted">On par</span>;
  const tone = abs >= 2 ? "text-caution" : "";
  return (
    <span className={`font-semibold ${tone}`}>
      {abs.toFixed(abs < 10 ? 2 : 1)}% {pct > 0 ? "above" : "below"}
    </span>
  );
}

function Exit({ row }: { row: RefRow }) {
  if (!row.solana) return <span className="text-muted">Not on Solana</span>;
  const exit = exitLevel(row.solana.liquidity);
  if (!exit) return <span className="text-muted">No pools</span>;
  return (
    <span className="inline-flex flex-col items-end">
      <span className="flex items-center gap-1.5">
        <span aria-hidden="true" className="inline-flex gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => <i key={n} className={`h-3 w-1 rounded-sm bg-current ${n <= exit.notches ? "" : "opacity-25"}`} />)}
        </span>
        {exit.label}
      </span>
      <span className="text-[13px] text-muted">{usdCompact(row.solana.liquidity)} in pools</span>
    </span>
  );
}

function Table({ rows, caption }: { rows: RefRow[]; caption: string }) {
  return (
    <table className="w-full text-sm tabular-nums">
      <caption className="sr-only">{caption}</caption>
      <thead className="text-left text-muted">
        <tr className="border-b border-line">
          <th className="py-2 pr-3 font-semibold">Token</th>
          <th className="hidden py-2 pr-3 text-right font-semibold md:table-cell">Real thing</th>
          <th className="py-2 pr-3 text-right font-semibold">Against it</th>
          <th className="py-2 text-right font-semibold">On Solana</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-line last:border-b-0">
            <td className="py-2.5 pr-3">
              <Link href={r.href} className="flex min-w-0 items-center gap-2.5">
                <Logo image={r.image} letter={r.symbol.slice(0, 1)} size={28} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.symbol}</span>
                  <span className="block truncate text-[13px] text-muted">{usd(r.price)}</span>
                </span>
              </Link>
            </td>
            <td className="hidden py-2.5 pr-3 text-right md:table-cell">
              <span className="block">{r.ref != null ? usd(r.ref) : ""}</span>
              <span className="block text-[13px] text-muted">{r.refLabel}</span>
            </td>
            <td className="py-2.5 pr-3 text-right"><Gap pct={r.gapPct} /></td>
            <td className="py-2.5 text-right"><Exit row={r} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Each real world token next to the real thing it follows, then whether it can be bought and sold on Solana. */
export function RwaReference({ board }: { board: RwaBoard }) {
  const stocks = [...board.stocks].sort((a, b) => (b.solana?.liquidity ?? 0) - (a.solana?.liquidity ?? 0)).slice(0, 20);
  const sections = [
    {
      id: "metals", title: "Gold and silver", rows: board.metals,
      note: `Against the metal's spot price from CoinGecko: gold ${usd(board.goldOz)} and silver ${usd(board.silverOz)} a troy ounce. A token a few percent above spot costs more than the metal it holds.`,
    },
    {
      id: "shares", title: "Tokenized shares on Solana", rows: stocks,
      note: "xStocks against other issuers' tokens of the same share (Ondo, bStocks, Robinhood and more). Stock markets close at night and on weekends, so tokens can drift apart then. Sorted by pool money on Solana.",
    },
    { id: "stables", title: "Stablecoins", rows: board.stables, note: "Against the money each one tracks. Anything more than half a percent away from it is worth a look." },
  ];
  return (
    <section aria-labelledby="real-thing" className="mb-6 rounded-card bg-card p-5">
      <h2 id="real-thing" className="text-lg font-bold">Price against the real thing</h2>
      <p className="mt-1 max-w-[80ch] text-sm text-muted">
        A token that follows something real should cost about what the real thing costs. A big gap means thin trading, closed markets or doubts about what backs it. The last column says how easily you could sell it again on Solana.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-6 xl:grid-cols-2">
        {sections.map((s) => (
          <div key={s.id} className={`min-w-0 ${s.id === "shares" ? "xl:row-span-2" : ""}`}>
            <h3 className="font-semibold">{s.title}</h3>
            <p className="mb-1 text-[13px] text-muted">{s.note}</p>
            {s.rows.length ? <Table rows={s.rows} caption={s.title} /> : <p className="text-sm text-muted">Did not load. Trying again on the next visit.</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
