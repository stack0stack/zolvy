import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Columns } from "@/components/charts";
import { FollowButton } from "@/components/copy";
import { VersusForm } from "@/components/versus-form";
import { WalletAvatar } from "@/components/wallet-avatar";
import { isAddress } from "@/lib/address";
import { shortAddress, usdCompact } from "@/lib/format";
import { getKnownName, getMemeTraders, getTraderStyle, getWalletReport, type TraderStyle, type WalletReport } from "@/lib/traders";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = { title: "Trader vs trader: two Solana wallets side by side", description: "Put two Solana wallets next to each other: what they hold, realised and open profit, winning tokens, how big they buy, how long they hold and the hours they trade." };

type Props = PageProps<"/versus">;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const signed = (v: number | null) => (v == null ? "No data" : `${v >= 0 ? "+" : "-"}${usdCompact(Math.abs(v))}`);
const span = (minutes: number | null) => (minutes == null ? "No data" : minutes < 1 ? "Under a minute" : minutes < 90 ? `${Math.round(minutes)} minutes` : minutes < 2880 ? `${Math.round(minutes / 60)} hours` : `${Math.round(minutes / 1440)} days`);

export default function Page({ searchParams }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Trader vs trader</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">Two wallets next to each other, on the same numbers. Useful when you can only follow one of them, or to hold your own wallet against a trader you copy.</p>
      <Suspense fallback={<div className="skeleton h-[420px] w-full rounded-[14px]" aria-label="Loading" />}>
        <Versus searchParams={searchParams} />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> The bolder figure in a row is the larger one, not the better one: read each row for what it measures.</p>
    </main>
  );
}

async function Versus({ searchParams }: { searchParams: Props["searchParams"] }) {
  const q = await searchParams;
  const a = one(q.a).trim();
  const b = one(q.b).trim();
  const board = await getMemeTraders().catch(() => null);
  const top = (board ? [...board.named.filter((t) => t.byHand), ...board.hand] : []).filter((t, i, all) => all.findIndex((x) => x.wallet === t.wallet) === i).slice(0, 8).map((t) => ({ address: t.wallet, name: t.name ?? shortAddress(t.wallet) }));
  const ready = isAddress(a) && isAddress(b) && a !== b;
  return (
    <div className="flex flex-col gap-4">
      <VersusForm key={`${a}:${b}`} a={isAddress(a) ? a : ""} b={isAddress(b) ? b : ""} top={top} />
      {ready ? (
        <Suspense fallback={<div className="skeleton h-[640px] w-full rounded-[14px]" aria-label="Loading both wallets" />}>
          <Table a={a} b={b} />
        </Suspense>
      ) : (
        <>
        {top.length >= 4 && (
          <section className="rounded-card bg-card p-5">
            <h2 className="font-semibold">Or open a ready pair from today&apos;s top traders</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {[0, 2, 4, 6].filter((i) => top[i + 1]).map((i) => (
                <li key={top[i].address}>
                  <Link href={`/versus?a=${top[i].address}&b=${top[i + 1].address}`} className="press lift flex min-h-14 items-center gap-2 rounded-xl bg-raised px-3">
                    <WalletAvatar address={top[i].address} size={30} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{top[i].name}</span>
                    <span className="text-sm text-muted">vs</span>
                    <span className="min-w-0 flex-1 truncate text-right font-semibold">{top[i + 1].name}</span>
                    <WalletAvatar address={top[i + 1].address} size={30} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="rounded-card bg-card p-5">
          <h2 className="font-semibold">What gets compared</h2>
          <ul className="mt-2 flex flex-wrap gap-1.5 text-[13px]">
            {["Holds now", "Realised profit", "Open profit", "Winning tokens", "In hard to sell tokens", "Usual buy", "Biggest buy", "Usually holds", "Trades per active day", "Tokens traded", "Pace", "Hours of the day"].map((label) => (
              <li key={label} className="rounded-full bg-raised px-2.5 py-1">{label}</li>
            ))}
          </ul>
        </section>
        </>
      )}
    </div>
  );
}

type Side = { address: string; name: string | null; report: WalletReport | null; style: TraderStyle | null };
async function load(address: string): Promise<Side> {
  const [report, style, name] = await Promise.all([getWalletReport(address).catch(() => null), getTraderStyle(address).catch(() => null), getKnownName(address).catch(() => null)]);
  return { address, name, report, style };
}

async function Table({ a, b }: { a: string; b: string }) {
  const [left, right] = await Promise.all([load(a), load(b)]);
  const rows: { label: string; value: (s: Side) => number | null; text: (s: Side) => string; tone?: (s: Side) => string }[] = [
    { label: "Holds now", value: (s) => s.report?.valueUsd ?? null, text: (s) => usdCompact(s.report?.valueUsd) },
    { label: "Realised profit", value: (s) => s.report?.realizedUsd ?? null, text: (s) => signed(s.report?.realizedUsd ?? null), tone: (s) => ((s.report?.realizedUsd ?? 0) > 0 ? "text-up" : (s.report?.realizedUsd ?? 0) < 0 ? "text-down" : "") },
    { label: "Open profit", value: (s) => s.report?.unrealizedUsd ?? null, text: (s) => signed(s.report?.unrealizedUsd ?? null), tone: (s) => ((s.report?.unrealizedUsd ?? 0) > 0 ? "text-up" : (s.report?.unrealizedUsd ?? 0) < 0 ? "text-down" : "") },
    { label: "Winning tokens", value: (s) => s.report?.winRate ?? null, text: (s) => (s.report?.winRate != null ? `${Math.round(s.report.winRate)}%` : "No data") },
    { label: "In hard to sell tokens", value: (s) => s.report?.hardToSellPct ?? null, text: (s) => (s.report?.hardToSellPct != null ? `${Math.round(s.report.hardToSellPct)}%` : "No data") },
    { label: "Usual buy", value: (s) => s.style?.medianBuyUsd ?? null, text: (s) => (s.style?.medianBuyUsd != null ? usdCompact(s.style.medianBuyUsd) : "No data") },
    { label: "Biggest buy", value: (s) => s.style?.biggestBuyUsd ?? null, text: (s) => (s.style?.biggestBuyUsd != null ? usdCompact(s.style.biggestBuyUsd) : "No data") },
    { label: "Usually holds", value: (s) => s.style?.medianHoldMinutes ?? null, text: (s) => span(s.style?.medianHoldMinutes ?? null) },
    { label: "Trades per active day", value: (s) => s.style?.tradesPerDay ?? null, text: (s) => (s.style?.tradesPerDay != null ? Math.round(s.style.tradesPerDay).toLocaleString("en-US") : "No data") },
    { label: "Tokens traded", value: (s) => s.style?.tokens ?? null, text: (s) => (s.style ? s.style.tokens.toLocaleString("en-US") : "No data") },
    { label: "Pace", value: () => null, text: (s) => s.style?.pace ?? "No data" },
  ];
  const head = (s: Side) => (
    <div className="flex min-w-0 items-center gap-2.5">
      <WalletAvatar address={s.address} />
      <Link href={`/w/${s.address}`} className="min-w-0 flex-1">
        <span className={`block truncate font-semibold ${s.name ? "" : "font-mono text-[15px]"}`}>{s.name ?? shortAddress(s.address)}</span>
        <span className="block truncate text-[12px] text-brand-text underline underline-offset-2">Open this wallet</span>
      </Link>
    </div>
  );
  const hours = (s: Side) => s.style?.hours ?? new Array<number>(24).fill(0);
  const labels = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);
  return (
    <>
      <section aria-label="The two wallets on the same numbers" className="rounded-card bg-card">
        <div className="grid grid-cols-2 gap-4 border-b border-line p-4">
          {[left, right].map((s) => (
            <div key={s.address} className="flex min-w-0 flex-col gap-2">
              {head(s)}
              <FollowButton address={s.address} name={s.name ?? undefined} small />
            </div>
          ))}
        </div>
        <table className="w-full table-fixed text-sm">
          <tbody>
            {rows.map((r) => {
              const l = r.value(left);
              const rr = r.value(right);
              const bold = (mine: number | null, other: number | null) => (mine != null && other != null && mine > other ? "font-bold" : "font-medium");
              return (
                <tr key={r.label} className="border-b border-line last:border-b-0">
                  <td className={`py-2.5 pr-2 pl-4 ${bold(l, rr)} ${r.tone?.(left) ?? ""}`}>{r.text(left)}</td>
                  <th scope="row" className="w-[34%] px-1 py-2.5 text-center text-[12px] font-normal text-muted">{r.label}</th>
                  <td className={`py-2.5 pr-4 pl-2 text-right ${bold(rr, l)} ${r.tone?.(right) ?? ""}`}>{r.text(right)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[left, right].map((s) => (
          <section key={s.address} aria-label={`When ${s.name ?? shortAddress(s.address)} trades`} className="rounded-card bg-card px-5 py-4">
            <h2 className="text-sm font-semibold">When {s.name ?? shortAddress(s.address)} trades, by hour (UTC)</h2>
            <div className="mt-3">
              <Columns values={hours(s)} labels={labels} label="Trades per hour of the day" />
            </div>
            <p className="mt-2 text-[13px] text-muted">{s.style ? `From its latest ${s.style.trades.toLocaleString("en-US")} token trades.` : "No trades on record."}</p>
            {s.report && s.report.best.length > 0 && (
              <p className="mt-2 text-sm">
                <span className="text-muted">Best closed: </span>
                {s.report.best.slice(0, 3).map((t, i) => (
                  <span key={t.address}>
                    {i > 0 && ", "}
                    <Link href={`/t/${t.address}`} className="font-semibold underline-offset-2 hover:underline">{t.symbol}</Link> <span className={t.realizedUsd >= 0 ? "text-up" : "text-down"}>{signed(t.realizedUsd)}</span>
                  </span>
                ))}
              </p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
