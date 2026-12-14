import { BadgeCheck, Clock, Gauge } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FollowButton, TradeList } from "@/components/copy";
import { Columns, SignedBar } from "@/components/charts";
import { PnlBoard } from "@/components/pnl-calendar";
import { StickySide } from "@/components/sticky-side";
import { SharePnl } from "@/components/small";
import { Toc } from "@/components/toc";
import { WalletAvatar } from "@/components/wallet-avatar";
import { isAddress } from "@/lib/address";
import { direction, percent, shortAddress, usdCompact } from "@/lib/format";
import { getKnownName, getPnlCalendar, getTraderStyle, getWalletReport, getWalletTrades } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

type Props = PageProps<"/w/[address]">;

export const metadata: Metadata = { title: "Trader", description: "What this Solana wallet holds, how its trades went, and its latest buys and sells." };

export default function Page({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <Suspense fallback={<div className="skeleton h-80 w-full rounded-[14px]" aria-label="Loading trader" />}>
        <Trader params={params} />
      </Suspense>
    </main>
  );
}

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const signed = (v: number | null) => (v == null ? "No data" : `${v >= 0 ? "+" : "−"}${usdCompact(Math.abs(v))}`);
const tone = (v: number | null) => (v == null || v === 0 ? "" : v > 0 ? "text-up" : "text-down");

async function Trader({ params }: { params: Props["params"] }) {
  const { address } = await params;
  if (!isAddress(address)) {
    return <p className="rounded-card bg-card p-5">That is not a Solana address. Check for missing characters.</p>;
  }
  const report = await getWalletReport(address).catch(() => null);
  if (!report) {
    return (
      <div className="rounded-card bg-card p-5">
        <h1 className="font-display text-xl font-bold tracking-tight">This wallet did not load</h1>
        <DidNotLoad className="mt-2 text-muted">CoinGecko did not answer for this address.</DidNotLoad>
      </div>
    );
  }
  const peak = Math.max(1, ...report.tokens.map((t) => Math.abs(t.realizedUsd + (t.unrealizedUsd ?? 0))));
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-3">
        <WalletAvatar address={address} size={48} />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-x-2 font-display text-xl font-bold tracking-tight">
            Trader {shortAddress(address)}
            <Suspense fallback={null}>
              <Known address={address} />
            </Suspense>
          </h1>
          <a href={`https://solscan.io/account/${address}`} target="_blank" rel="noopener" className="block truncate font-mono text-[13px] text-brand-text underline underline-offset-2">
            {address}
          </a>
        </div>
        {!report.empty && report.realizedUsd != null && (
          <SharePnl
            card={{
              title: `Trader ${shortAddress(address)}: realised profit`,
              big: signed(report.realizedUsd),
              tone: report.realizedUsd > 0 ? "up" : report.realizedUsd < 0 ? "down" : "flat",
              lines: [
                report.winRate != null ? `Winning tokens ${Math.round(report.winRate)}% · holds ${usdCompact(report.valueUsd)}` : `Holds ${usdCompact(report.valueUsd)}`,
              ],
            }}
          />
        )}
        <FollowButton address={address} />
      </header>

      <Toc items={[{ id: "summary", label: "Summary" }, { id: "calendar", label: "PnL calendar" }, { id: "trades", label: "Latest trades" }, { id: "tokens", label: "Token by token" }, { id: "style", label: "How it trades" }, { id: "holdings", label: "Holdings" }, { id: "best", label: "Best trades" }]} />
      {report.empty && <p className="rounded-card bg-card p-4 text-sm">CoinGecko has no balance or trading record for this wallet yet. It may be new, empty, or not indexed.</p>}
      <dl id="summary" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Holds now" value={usdCompact(report.valueUsd)} />
        <Stat label="Realised profit" value={report.empty ? "No data" : signed(report.realizedUsd)} tone={report.empty ? "" : tone(report.realizedUsd)} />
        <Stat label="Open profit" value={report.empty ? "No data" : signed(report.unrealizedUsd)} tone={report.empty ? "" : tone(report.unrealizedUsd)} />
        <Stat label="Winning tokens" value={report.winRate != null ? `${Math.round(report.winRate)}%` : "No data"} />
        <Stat label="In hard to sell tokens" value={report.hardToSellPct != null ? `${Math.round(report.hardToSellPct)}%` : "No data"} />
      </dl>

      <Suspense fallback={<div className="skeleton h-[420px] w-full rounded-[14px]" aria-label="Loading PnL calendar" />}>
        <Calendar address={address} />
      </Suspense>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <section id="trades" aria-labelledby="trades-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="trades-title" className="font-semibold">Latest trades</h2>
            <Suspense fallback={<div className="skeleton mt-3 h-64 w-full" aria-label="Loading trades" />}>
              <Trades address={address} />
            </Suspense>
          </section>

          <section id="tokens" aria-labelledby="tokens-title" className="rounded-card bg-card py-4">
            <h2 id="tokens-title" className="px-5 font-semibold">Profit token by token</h2>
            <p className="px-5 text-sm text-muted">The tokens that moved this wallet&apos;s result the most, either way.</p>
            {report.tokens.length === 0 ? (
              <p className="px-5 py-3 text-muted">No token results on record.</p>
            ) : (
              <div className="relative mt-2 overflow-x-auto">
                <table className="w-full min-w-[460px] text-sm">
                  <thead>
                    <tr className="text-[12px] text-muted">
                      <th scope="col" className="py-2 pr-2 pl-5 text-left font-medium">Token</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">Bought</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">Sold</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">Realised</th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">Still open</th>
                      <th scope="col" aria-label="Result as a bar" className="hidden w-28 py-2 pr-5 pl-2 sm:table-cell" />
                    </tr>
                  </thead>
                  <tbody>
                    {report.tokens.map((t) => (
                      <tr key={t.address} className="border-t border-line">
                        <th scope="row" className="py-2.5 pr-2 pl-5 text-left">
                          <Link href={`/t/${t.address}`} className="font-semibold underline-offset-2 hover:underline">{t.symbol}</Link>
                        </th>
                        <td className="px-2 py-2.5 text-right whitespace-nowrap">{usdCompact(t.boughtUsd)}</td>
                        <td className="px-2 py-2.5 text-right whitespace-nowrap">{usdCompact(t.soldUsd)}</td>
                        <td className={`px-2 py-2.5 text-right font-semibold whitespace-nowrap ${tone(t.realizedUsd)}`}>{signed(t.realizedUsd)}</td>
                        <td className={`px-2 py-2.5 text-right whitespace-nowrap ${tone(t.unrealizedUsd)}`}>{t.unrealizedUsd == null ? "None" : signed(t.unrealizedUsd)}</td>
                        <td className="hidden py-2.5 pr-5 pl-2 align-middle sm:table-cell">
                          <SignedBar value={t.realizedUsd + (t.unrealizedUsd ?? 0)} peak={peak} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <StickySide className="flex flex-col gap-4">
          <Suspense fallback={<div className="skeleton h-[420px] w-full rounded-[14px]" aria-label="Loading trading style" />}>
            <Style address={address} />
          </Suspense>
          <section id="holdings" aria-labelledby="holds-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="holds-title" className="font-semibold">Biggest holdings</h2>
            {report.holdings.length === 0 && <p className="py-3 text-muted">No holdings data.</p>}
            <ul className="mt-1">
              {report.holdings.map((h) => (
                <li key={h.address} className="border-b border-line last:border-b-0">
                  <Link href={`/t/${h.address}`} className="flex min-h-11 items-center justify-between gap-3 py-1.5 text-sm">
                    <span className="truncate font-semibold">{h.symbol}</span>
                    <span className="text-right">
                      {usdCompact(h.valueUsd)} <span className={`ml-1 ${TONE[direction(h.change24h)]}`}>{percent(h.change24h)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section id="best" aria-labelledby="best-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="best-title" className="font-semibold">Best closed trades</h2>
            {report.best.length === 0 && <p className="py-3 text-muted">No closed trades on record.</p>}
            <ul className="mt-1">
              {report.best.map((b) => (
                <li key={b.address} className="border-b border-line last:border-b-0">
                  <Link href={`/t/${b.address}`} className="flex min-h-11 items-center justify-between gap-3 py-1.5 text-sm">
                    <span className="truncate font-semibold">{b.symbol}</span>
                    <span className={tone(b.realizedUsd)}>{signed(b.realizedUsd)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </StickySide>
      </div>
      <p className="text-sm text-muted"><PoweredBy /> A past profit does not tell you the next trade will win.</p>
    </div>
  );
}

/** The public name of this wallet, when CoinGecko has one on record. */
async function Known({ address }: { address: string }) {
  const name = await getKnownName(address).catch(() => null);
  if (!name) return null;
  return (
    <span className="pop-in flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 font-sans text-sm font-semibold tracking-normal" title="Name from CoinGecko's address labels">
      <BadgeCheck aria-hidden="true" className="size-4 text-brand-text" />
      {name}
    </span>
  );
}

const span = (minutes: number) => {
  if (minutes < 1) return `${Math.max(1, Math.round(minutes * 60))} seconds`;
  if (minutes < 90) return `${Math.round(minutes)} minutes`;
  if (minutes < 2880) return `${Math.round(minutes / 60)} hours`;
  return `${Math.round(minutes / 1440)} days`;
};

/** How the wallet trades: size, pace, hold time and the hours it is active, from its token trades of the last 30 days. */
async function Style({ address }: { address: string }) {
  const style = await getTraderStyle(address).catch(() => null);
  if (!style || style.trades === 0) {
    return (
      <section id="style" aria-labelledby="style-title" className="rounded-card bg-card px-5 py-4">
        <h2 id="style-title" className="flex items-center gap-2 font-semibold">
          <Gauge aria-hidden="true" className="size-[18px] text-muted" />
          How this wallet trades
        </h2>
        {style ? <p className="mt-1 text-muted">No token trades on record, so there is no pattern to read.</p> : <DidNotLoad className="mt-1 text-muted">The trading pattern did not load.</DidNotLoad>}
      </section>
    );
  }
  const busiest = style.hours.indexOf(Math.max(...style.hours));
  const facts = [
    { label: "Usual buy", value: style.medianBuyUsd != null ? usdCompact(style.medianBuyUsd) : "No data" },
    { label: "Biggest buy", value: style.biggestBuyUsd != null ? usdCompact(style.biggestBuyUsd) : "No data" },
    { label: "Usually holds", value: style.medianHoldMinutes != null ? span(style.medianHoldMinutes) : "No data" },
    { label: "Trades per active day", value: style.tradesPerDay != null ? Math.round(style.tradesPerDay).toLocaleString("en-US") : "No data" },
    { label: "Tokens traded", value: style.tokens.toLocaleString("en-US") },
    { label: "Buys / sells", value: `${style.buys} / ${style.sells}` },
  ];
  return (
    <section id="style" aria-labelledby="style-title" className="rounded-card bg-card px-5 py-4">
      <h2 id="style-title" className="flex items-center gap-2 font-semibold">
        <Gauge aria-hidden="true" className="size-[18px] text-brand-text" />
        How this wallet trades
      </h2>
      <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1 text-sm font-semibold">
        <Clock aria-hidden="true" className="size-4 text-muted" />
        {style.pace}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        {facts.map((f) => (
          <div key={f.label} className="rounded-xl bg-raised px-3 py-2">
            <dt className="text-[12px] text-muted">{f.label}</dt>
            <dd className="font-semibold">{f.value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-4 mb-2 text-sm font-semibold">When it trades, by hour (UTC)</h3>
      <Columns values={style.hours} labels={style.hours.map((_, h) => `${String(h).padStart(2, "0")}:00`)} label={`Trades per hour of the day. Busiest at ${String(busiest).padStart(2, "0")}:00 UTC.`} />
      <p className="mt-3 text-[13px] text-muted">
        From its latest {style.trades.toLocaleString("en-US")} token trades{style.from ? `, since ${style.from.slice(0, 10)}` : ""}. Busiest around {String(busiest).padStart(2, "0")}:00 UTC.
        {style.quickPct != null ? ` ${Math.round(style.quickPct)}% of its closed trades lasted under 10 minutes.` : ""}
        {style.pace === "Flips in minutes" ? " A wallet this fast is hard to copy by hand: the price has moved before you can sign." : ""}
      </p>
    </section>
  );
}

/** The month calendar, filled on the server so it is on the page as soon as the page is. */
async function Calendar({ address }: { address: string }) {
  const data = await getPnlCalendar(address).catch(() => null);
  if (!data) return <DidNotLoad id="calendar" className="rounded-card bg-card p-5">The PnL calendar did not load.</DidNotLoad>;
  if (data.days.length === 0) {
    return (
      <section id="calendar" aria-labelledby="cal-empty" className="rounded-card bg-card p-5">
        <h2 id="cal-empty" className="font-semibold">PnL calendar</h2>
        <p className="mt-1 text-muted">No token trades on record for this wallet, so there are no days to show.</p>
      </section>
    );
  }
  return <PnlBoard wallets={[data]} single />;
}

async function Trades({ address }: { address: string }) {
  const trades = await getWalletTrades(address).catch(() => null);
  if (!trades) return <DidNotLoad className="py-4">Trades did not load.</DidNotLoad>;
  return <TradeList trades={trades} filters />;
}

function Stat({ label, value, tone: t = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-card bg-card p-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`mt-0.5 font-semibold ${t}`}>{value}</dd>
    </div>
  );
}
