"use client";

import { Scale, X } from "lucide-react";
import Link from "next/link";
import { useNavigate } from "./nav-progress";
import { useState } from "react";
import { isAddress, SOL_MINT } from "@/lib/address";
import { sellable, type Check, type Verdict } from "@/lib/checks";
import { exitLevel } from "@/lib/exit";
import { direction, percent, shortAddress, usd, usdCompact } from "@/lib/format";
import type { CoinDetail } from "@/lib/markets";
import type { TokenDetail } from "@/lib/onchain";
import { describeMinutes, useSettings, writeSettings } from "@/lib/settings";
import { useFollows } from "./copy";
import { DeviceData } from "./device-data";
import { Prefs } from "./prefs";
import { Sparkline } from "./charts";
import { BAND_TONE, Mark } from "./risk";
import { Logo, TokenInput, type Picked } from "./token-input";
import { WalletAvatar } from "./wallet-avatar";
import { useWallet } from "./wallet-provider";
import { useWatchlist } from "./watchlist";
import { StillTrying, useLoad } from "./use-load";
import { PoweredBy } from "@/components/powered-by";
import { LocalPrice } from "./local-money";

const INPUT = "min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 text-base outline-none focus-visible:border-brand-text";
/** From longest to shortest; the longest that fits the box is shown. */
const PICK_HINTS = ["Type a letter, a name, or paste an address", "A token name or address", "Name or address"] as const;
const BTN = "press min-h-12 rounded-full px-5 font-semibold";
const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const VERDICT_TONE: Record<Verdict["level"], string> = { clear: "text-up", slow: "text-caution", walk: "text-down" };
type Subject = { kind: "token"; address: string } | { kind: "coin"; id: string };
type TokenInfo = { kind: "token"; token: TokenDetail; verdict: Verdict; checks: Check[]; solPrice: number | null };
type CoinInfo = { kind: "coin"; coin: CoinDetail; solPrice: number | null };
type Loaded = TokenInfo | CoinInfo;
type Load<T> = { status: "idle" } | { status: "loading"; slow?: boolean } | { status: "ok"; data: T } | { status: "error"; message: string };

const QUICK: { label: string; subject: Subject }[] = [
  { label: "SOL", subject: { kind: "token", address: SOL_MINT } },
  { label: "JUP", subject: { kind: "token", address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" } },
  { label: "BONK", subject: { kind: "token", address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" } },
  { label: "WIF", subject: { kind: "token", address: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" } },
  { label: "BTC", subject: { kind: "coin", id: "bitcoin" } },
  { label: "ETH", subject: { kind: "coin", id: "ethereum" } },
];
const keyOf = (s: Subject | null) => (s ? (s.kind === "token" ? `token:${s.address}` : `coin:${s.id}`) : null);
const toSubject = (p: Picked): Subject => (p.kind === "coin" ? { kind: "coin", id: p.id } : { kind: "token", address: p.address });

/**
 * Loads a Solana token (with its checks) or a spot coin, whichever was picked. A read that fails
 * for a passing reason is tried again by itself; only an address CoinGecko does not know ends in an error.
 */
function useSubject(subject: Subject | null): Load<Loaded> {
  const key = keyOf(subject);
  const cut = key ? key.indexOf(":") : -1;
  const kind = key ? key.slice(0, cut) : "";
  const id = key ? key.slice(cut + 1) : "";
  const load = useLoad<Record<string, unknown>>(key ? (kind === "token" ? `/api/token?address=${id}` : `/api/coin?id=${encodeURIComponent(id)}`) : null);
  if (!key) return { status: "idle" };
  // A coin that lives on Solana comes back as its token, with checks. The answer says which it is.
  if (load.data) return { status: "ok", data: { kind, ...load.data } as Loaded };
  if (load.final) return { status: "error", message: load.message };
  return { status: "loading", slow: load.failed >= 2 };
}

const nameOf = (i: Loaded) => (i.kind === "token" ? i.token.name : i.coin.name);
const symbolOf = (i: Loaded) => (i.kind === "token" ? i.token.symbol : i.coin.symbol);
const imageOf = (i: Loaded) => (i.kind === "token" ? i.token.image : i.coin.image);
const hrefOf = (i: Loaded) => (i.kind === "token" ? `/t/${i.token.address}` : `/c/${i.coin.id}`);
const priceOf = (i: Loaded) => (i.kind === "token" ? i.token.price : i.coin.price);
const dayOf = (i: Loaded) => (i.kind === "token" ? (i.token.pool?.change.h24 ?? null) : i.coin.h24);

/** The search box plus what is picked right now. Lists matches from the first letter. */
function Picker({ id, label, picked, side, onPick }: { id: string; label: string; picked: Subject | null; side: Load<Loaded>; onPick: (s: Subject | null) => void }) {
  return (
    <div>
      <TokenInput id={id} label={label} kinds={["coin", "token"]} placeholder={PICK_HINTS} onPick={(p) => onPick(toSubject(p))} />
      {picked ? (
        <div className="mt-2 flex min-h-12 items-center gap-2.5 rounded-xl bg-raised px-3">
          {side.status === "ok" ? <Logo image={imageOf(side.data)} letter={symbolOf(side.data).slice(0, 1)} size={28} /> : <span className="skeleton size-7 rounded-full" />}
          <span className="min-w-0 flex-1 truncate">
            {side.status === "ok" && (
              <>
                <span className="font-semibold">{symbolOf(side.data)}</span> <span className="text-sm text-muted">{nameOf(side.data)}</span>
              </>
            )}
            {side.status === "loading" && (
              <span className="flex items-center gap-2 text-sm text-muted">
                <span aria-hidden="true" className="spinner" />
                {side.slow ? "Slow to arrive. Still trying by itself." : "Loading"}
              </span>
            )}
            {side.status === "error" && <span className="text-sm text-down">{side.message}</span>}
          </span>
          <button type="button" onClick={() => onPick(null)} aria-label={`Remove the ${label.toLowerCase()}`} className="press grid size-9 shrink-0 place-items-center rounded-full bg-card">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {QUICK.map((q) => (
            <button key={q.label} type="button" onClick={() => onPick(q.subject)} className="press min-h-10 rounded-full bg-raised px-3.5 text-sm font-semibold">
              {q.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ageText(hours: number | null | undefined): string {
  if (hours == null) return "No data";
  return hours < 48 ? `${Math.max(1, Math.round(hours))} hours` : `${Math.round(hours / 24)} days`;
}

const PAIRS: { label: string; a: Subject; b: Subject }[] = [
  { label: "SOL and JUP", a: QUICK[0].subject, b: QUICK[1].subject },
  { label: "BONK and WIF", a: QUICK[2].subject, b: QUICK[3].subject },
  { label: "Bitcoin and Ethereum", a: QUICK[4].subject, b: QUICK[5].subject },
  { label: "Solana and Ethereum", a: { kind: "coin", id: "solana" }, b: QUICK[5].subject },
];

type Row = { label: string; token?: (i: TokenInfo) => React.ReactNode; coin?: (i: CoinInfo) => React.ReactNode };
const yesNo = (v: string | null | undefined) => (v === "no" ? "No" : v === "yes" ? <span className="text-down">Yes</span> : "No data");
const change = (v: number | null | undefined) => <span className={TONE[direction(v)]}>{percent(v)}</span>;
const count = (v: number | null | undefined) => (v != null ? v.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 }) : "No data");

const ROWS: Row[] = [
  { label: "Check result", token: (i) => <span className={`font-semibold ${VERDICT_TONE[i.verdict.level]}`}>{i.verdict.label}</span> },
  { label: "Risk score", token: (i) => <span className={BAND_TONE[i.verdict.band]}>{i.verdict.score} of 100, {i.verdict.band.toLowerCase()}</span> },
  { label: "Rank by market cap", coin: (i) => (i.coin.rank ? `#${i.coin.rank}` : "No data") },
  { label: "Price", token: (i) => usd(i.token.price), coin: (i) => usd(i.coin.price) },
  { label: "24 hours", token: (i) => change(i.token.pool?.change.h24), coin: (i) => change(i.coin.h24) },
  { label: "1 hour", token: (i) => change(i.token.pool?.change.h1) },
  { label: "7 days", coin: (i) => change(i.coin.d7) },
  { label: "30 days", coin: (i) => change(i.coin.d30) },
  { label: "Market cap", token: (i) => usdCompact(i.token.marketCap ?? i.token.fdv), coin: (i) => usdCompact(i.coin.marketCap) },
  { label: "Traded in 24h", token: (i) => usdCompact(i.token.volume24h), coin: (i) => usdCompact(i.coin.volume) },
  { label: "From its all-time high", coin: (i) => change(i.coin.athChange) },
  { label: "Pool money", token: (i) => usdCompact(sellable(i.token)) },
  { label: "Selling again", token: (i) => exitLevel(sellable(i.token))?.label ?? "No data" },
  { label: "Holders", token: (i) => i.token.info?.holderCount?.toLocaleString("en-US") ?? "No data" },
  { label: "Top 10 wallets hold", token: (i) => (i.token.info?.top10Pct != null ? `${i.token.info.top10Pct.toFixed(1)}%` : "No data") },
  { label: "Creator holds", token: (i) => (i.token.info?.devPct != null ? `${i.token.info.devPct.toFixed(1)}%` : "No data") },
  { label: "Main pool age", token: (i) => ageText(i.token.pool?.ageHours) },
  { label: "Buys and sells, 24h", token: (i) => (i.token.pool?.h24 ? `${i.token.pool.h24.buys.toLocaleString("en-US")} / ${i.token.pool.h24.sells.toLocaleString("en-US")}` : "No data") },
  { label: "Can more be created", token: (i) => yesNo(i.token.info?.mintAuthority) },
  { label: "Can be frozen", token: (i) => yesNo(i.token.info?.freezeAuthority) },
  { label: "Checks with a problem", token: (i) => String(i.checks.filter((c) => c.status === "bad").length) },
  { label: "Checks to look at twice", token: (i) => String(i.checks.filter((c) => c.status === "warn").length) },
  { label: "In circulation", coin: (i) => count(i.coin.circulating) },
  { label: "Most that can exist", coin: (i) => (i.coin.maxSupply != null ? count(i.coin.maxSupply) : "No limit set") },
];

/** Two Solana tokens or spot coins side by side. */
export function CompareTool() {
  const [a, setA] = useState<Subject | null>(null);
  const [b, setB] = useState<Subject | null>(null);
  const left = useSubject(a);
  const right = useSubject(b);
  const kinds = new Set([left, right].flatMap((s) => (s.status === "ok" ? [s.data.kind] : [])));
  const rows = kinds.size === 0 ? ROWS.filter((r) => r.token) : ROWS.filter((r) => (kinds.has("token") && r.token) || (kinds.has("coin") && r.coin));
  const cell = (side: Load<Loaded>, row: Row) => {
    if (side.status === "loading") return <span className="skeleton inline-block h-4 w-16" />;
    if (side.status !== "ok") return <span className="font-normal text-muted">Not picked</span>;
    const value = side.data.kind === "token" ? row.token?.(side.data) : row.coin?.(side.data);
    return value ?? <span className="font-normal text-muted">Does not apply</span>;
  };
  const head = (side: Load<Loaded>, picked: Subject | null) =>
    side.status === "ok" ? (
      <Link href={hrefOf(side.data)} className="flex items-center gap-2 font-semibold text-brand-text">
        <Logo image={imageOf(side.data)} letter={symbolOf(side.data).slice(0, 1)} size={24} />
        <span className="truncate underline underline-offset-2">{symbolOf(side.data)}</span>
      </Link>
    ) : side.status === "error" ? (
      <span className="text-down">{side.message}</span>
    ) : picked ? (
      "Loading"
    ) : (
      <span className="font-normal text-muted">Not picked</span>
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 rounded-card bg-card p-5 sm:grid-cols-2">
        <Picker id="cmp-a" label="First token or coin" picked={a} side={left} onPick={setA} />
        <Picker id="cmp-b" label="Second token or coin" picked={b} side={right} onPick={setB} />
      </div>

      {!a && !b && (
        <section aria-labelledby="pairs-title" className="rounded-card bg-card p-5">
          <h2 id="pairs-title" className="font-semibold">Or start with a pair people often compare</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {PAIRS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setA(p.a);
                  setB(p.b);
                }}
                className="press lift flex min-h-14 items-center justify-between gap-3 rounded-xl bg-raised px-4 text-left font-semibold"
              >
                {p.label}
                <Scale aria-hidden="true" className="size-4 text-muted" />
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            Solana tokens are compared on their check result, risk score, pool money and holders. Spot coins are compared on rank, market cap, longer price changes and supply. You can mix the two.
          </p>
        </section>
      )}

      {!a && !b && (
        <section aria-labelledby="rows-title" className="rounded-card bg-card p-5">
          <h2 id="rows-title" className="font-semibold">What you will see side by side</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold">For a Solana token</h3>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {ROWS.filter((r) => r.token).map((r) => (
                  <li key={r.label} className="rounded-full bg-raised px-2.5 py-1 text-[13px]">{r.label}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold">For a spot coin</h3>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {ROWS.filter((r) => r.coin).map((r) => (
                  <li key={r.label} className="rounded-full bg-raised px-2.5 py-1 text-[13px]">{r.label}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {(a || b) && (
      <div className="relative overflow-x-auto rounded-card bg-card">
        <table className="w-full min-w-[320px] table-fixed text-sm">
          <thead>
            <tr className="text-left">
              <th scope="col" className="w-[38%] py-3 pr-2 pl-4 text-[12px] font-medium text-muted">Compared on</th>
              <th scope="col" className="px-2 py-3">{head(left, a)}</th>
              <th scope="col" className="py-3 pr-4 pl-2">{head(right, b)}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-line">
                <th scope="row" className="py-2.5 pr-2 pl-4 text-left font-normal text-muted">{row.label}</th>
                <td className="px-2 py-2.5 font-semibold">{cell(left, row)}</td>
                <td className="py-2.5 pr-4 pl-2 font-semibold">{cell(right, row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
      <p className="text-sm text-muted"><PoweredBy /> A comparison describes two assets. It does not say which one to buy.</p>
    </div>
  );
}

/** The price over the last 7 days as one line, with its low, high and change. Coins use daily market data, tokens their hourly pool candles. */
function Trend({ data }: { data: Loaded }) {
  const url = data.kind === "coin" ? `/api/coin-chart?id=${data.coin.id}&range=7d` : data.token.pool ? `/api/ohlcv?pool=${data.token.pool.address}&token=${data.token.address}&tf=1h` : null;
  const chart = useLoad<{ points?: { value: number }[]; candles?: { close: number }[] }>(url);
  const current = chart.data;
  const points = current ? (current.points ? current.points.map((p) => p.value) : (current.candles ?? []).slice(-168).map((c) => c.close)) : null;
  const symbol = symbolOf(data);
  const moved = points && points.length > 1 && points[0] > 0 ? ((points[points.length - 1] - points[0]) / points[0]) * 100 : null;
  return (
    <section aria-labelledby="conv-trend" className="rounded-card bg-card p-5">
      {/* avoid-ai-design-ignore: SD5 (the week's move is green or red by its direction) */}
      <h2 id="conv-trend" className="flex items-baseline justify-between gap-3 font-semibold">
        {symbol} over the last 7 days
        {moved != null && <span className={`text-sm ${TONE[direction(moved)]}`}>{percent(moved)}</span>}
      </h2>
      {!url && <p className="mt-2 text-sm text-muted">No pool on record for this token, so there is no price history to draw.</p>}
      {url && !current && <div className="skeleton mt-3 h-24 w-full" aria-label="Loading chart" />}
      {url && !current && chart.failed >= 2 && <StillTrying retry={chart.retry} className="mt-2 text-muted">The chart is slow to arrive.</StillTrying>}
      {current && (!points || points.length < 2) && <p className="mt-2 text-sm text-muted">There is not enough price history for this one to draw a line yet.</p>}
      {points && points.length > 1 && (
        <>
          <div className="mt-3">
            <Sparkline points={points} width={400} height={96} fluid label={`${symbol} price over the last 7 days`} />
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl bg-raised px-3 py-2">
              <dt className="text-[12px] text-muted">Lowest</dt>
              <dd className="font-semibold">{usd(Math.min(...points))}</dd>
            </div>
            <div className="rounded-xl bg-raised px-3 py-2">
              <dt className="text-[12px] text-muted">Highest</dt>
              <dd className="font-semibold">{usd(Math.max(...points))}</dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}

const AMOUNTS = [1, 10, 100, 1000, 10000];
const DOLLARS = [10, 50, 100, 500, 1000];

/** Token or coin amount to dollars and SOL, and back. */
export function ConvertTool() {
  const [subject, setSubject] = useState<Subject | null>({ kind: "token", address: SOL_MINT });
  const [amount, setAmount] = useState("1");
  const [dollars, setDollars] = useState("100");
  const info = useSubject(subject);
  const data = info.status === "ok" ? info.data : null;
  const price = data ? priceOf(data) : null;
  const solPrice = data?.solPrice ?? null;
  const symbol = data ? symbolOf(data) : "token";
  const isSol = subject ? (subject.kind === "token" ? subject.address === SOL_MINT : subject.id === "solana") : false;
  const n = Number(amount);
  const d = Number(dollars);
  const fmt = (v: number) => v.toLocaleString("en-US", { maximumSignificantDigits: 6 });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        <section className="rounded-card bg-card p-5">
          <Picker id="conv-token" label="Token or coin" picked={subject} side={info} onPick={setSubject} />
          {!subject && <p className="mt-3 text-sm text-muted">Pick what you want to convert. Matches list as you type.</p>}
          {data && (
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-raised p-3">
                <dt className="text-muted">Price of 1 {symbol}</dt>
                <dd className="font-display text-lg font-bold tracking-tight">{usd(price)}</dd>
                <dd><LocalPrice usd={price} /></dd>
              </div>
              <div className="rounded-xl bg-raised p-3">
                <dt className="text-muted">24 hours</dt>
                <dd className={`text-lg font-semibold ${TONE[direction(dayOf(data))]}`}>{percent(dayOf(data))}</dd>
              </div>
            </dl>
          )}
          {data && (
            <Link href={hrefOf(data)} className="mt-3 flex min-h-11 items-center font-semibold text-brand-text">
              Open {nameOf(data)}
            </Link>
          )}
        </section>

        <section aria-labelledby="conv-table" className="rounded-card bg-card px-5 py-4">
          <h2 id="conv-table" className="font-semibold">Quick amounts</h2>
          <div className="mt-2 grid grid-cols-2 gap-x-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[12px] text-muted">
                  <th scope="col" className="py-1.5 font-medium">{symbol}</th>
                  <th scope="col" className="py-1.5 text-right font-medium">US dollars</th>
                </tr>
              </thead>
              <tbody>
                {AMOUNTS.map((v) => (
                  <tr key={v} className="border-t border-line">
                    <th scope="row" className="py-2 text-left font-normal">{v.toLocaleString("en-US")}</th>
                    <td className="py-2 text-right font-semibold">{price != null ? usd(v * price) : <span className="skeleton inline-block h-4 w-14" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[12px] text-muted">
                  <th scope="col" className="py-1.5 font-medium">US dollars</th>
                  <th scope="col" className="py-1.5 text-right font-medium">{symbol}</th>
                </tr>
              </thead>
              <tbody>
                {DOLLARS.map((v) => (
                  <tr key={v} className="border-t border-line">
                    <th scope="row" className="py-2 text-left font-normal">${v.toLocaleString("en-US")}</th>
                    <td className="py-2 text-right font-semibold">{price ? fmt(v / price) : <span className="skeleton inline-block h-4 w-14" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-4">
        <section aria-labelledby="conv-a" className="rounded-card bg-card p-5">
          <h2 id="conv-a" className="font-semibold">How much is my {symbol} worth?</h2>
          <label htmlFor="conv-amount" className="mt-2 block text-sm text-muted">Amount of {symbol}</label>
          <input id="conv-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, "").slice(0, 18))} className={`${INPUT} mt-1`} />
          <p className="mt-3 font-display text-2xl font-bold">{price != null && n > 0 ? usd(n * price) : "$0.00"}</p>
          <p className="text-sm text-muted">{n > 0 ? (isSol ? "At the live SOL price" : price != null && solPrice ? `About ${fmt((n * price) / solPrice)} SOL` : "Loading price") : "Enter an amount"}</p>
        </section>
        <section aria-labelledby="conv-b" className="rounded-card bg-card p-5">
          <h2 id="conv-b" className="font-semibold">How much {symbol} do my dollars buy?</h2>
          <label htmlFor="conv-usd" className="mt-2 block text-sm text-muted">US dollars</label>
          <input id="conv-usd" inputMode="decimal" value={dollars} onChange={(e) => setDollars(e.target.value.replace(/[^0-9.]/g, "").slice(0, 12))} className={`${INPUT} mt-1`} />
          <p className="mt-3 font-display text-2xl font-bold">{price && d > 0 ? `${fmt(d / price)} ${symbol}` : `0 ${symbol}`}</p>
          <p className="text-sm text-muted">{solPrice && d > 0 && !isSol ? `About ${fmt(d / solPrice)} SOL. ` : ""}Before fees and before your trade moves the price. Get a real quote on the token page.</p>
        </section>
        {data && <Trend key={keyOf(subject) ?? "none"} data={data} />}
      </div>
      <p className="text-sm text-muted lg:col-span-2"><PoweredBy /></p>
    </div>
  );
}

/** Look inside any wallet without connecting it. */
export function XrayForm() {
  const navigate = useNavigate();
  const { entries } = useWallet();
  const { follows } = useFollows();
  const [text, setText] = useState("");
  const address = text.trim();
  const valid = isAddress(address);
  const quick = [...entries.map((e) => ({ address: e.address, name: e.name })), ...follows.map((f) => ({ address: f.address, name: f.name }))];
  return (
    <div className="flex flex-col gap-4">
      <form
        className="rounded-card bg-card p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) {
            navigate(`/w/${address}`);
          }
        }}
      >
        <label htmlFor="xray-address" className="font-semibold">Wallet address</label>
        <input id="xray-address" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Paste any Solana address" className={`${INPUT} mt-2 font-mono`} />
        {address.length >= 32 && !valid && <p className="mt-2 text-sm text-down">That does not look like a Solana address.</p>}
        <button type="submit" disabled={!valid} className={`${BTN} mt-3 w-full bg-brand text-white disabled:opacity-50`}>
          Look inside this wallet
        </button>
        <p className="mt-3 text-sm text-muted">You see what it holds, its realised and open profit, how many of its tokens won, and its latest trades. Nothing is connected or signed.</p>
      </form>
      {quick.length > 0 && (
        <section aria-labelledby="xray-quick" className="rounded-card bg-card px-5 py-4">
          <h2 id="xray-quick" className="font-semibold">Your wallets and the traders you follow</h2>
          <ul className="mt-1">
            {quick.map((q) => (
              <li key={q.address} className="border-b border-line last:border-b-0">
                <Link href={`/w/${q.address}`} className="flex min-h-12 items-center gap-3 py-1.5">
                  <WalletAvatar address={q.address} size={32} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{q.name}</span>
                  <span className="font-mono text-[13px] text-muted">{shortAddress(q.address)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

type RadarItem =
  | { address: string; found: false }
  | { address: string; found: true; symbol: string; name: string; image: string | null; price: number | null; change24h: number | null; liquidity: number | null; verdict: Verdict; flagged: Check[] };

/** Runs the checks again on every watchlist token and lists what needs a second look. */
export function RadarView() {
  const { list, ready } = useWatchlist();
  const key = list.map((t) => t.address).slice(0, 12).join(",");
  const radar = useLoad<{ items: RadarItem[] }>(key ? `/api/checks?addresses=${key}` : null);

  if (!ready) return <div className="skeleton h-72 w-full rounded-[14px]" aria-label="Checking your tokens" />;
  if (!key) {
    return (
      <div className="rounded-card bg-card p-5">
        <p className="font-semibold">Your watchlist is empty</p>
        <p className="mt-1 text-muted">The radar re-checks the tokens you watch. Open a token and tap Watch, then come back.</p>
        <Link href="/markets" className={`${BTN} mt-4 inline-flex items-center bg-brand text-white`}>
          Browse markets
        </Link>
      </div>
    );
  }
  const current = radar.data;
  if (!current) {
    return (
      <>
        {radar.failed >= 2 && <StillTrying retry={radar.retry} className="mb-3 rounded-card bg-card p-4">The checks are slow to run.</StillTrying>}
        <div className="skeleton h-72 w-full rounded-[14px]" aria-label="Checking your tokens" />
      </>
    );
  }

  const order: Record<Verdict["level"], number> = { walk: 0, slow: 1, clear: 2 };
  const items = [...current.items].sort((x, y) => (x.found ? order[x.verdict.level] : 3) - (y.found ? order[y.verdict.level] : 3));
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) =>
        item.found ? (
          <li key={item.address} className="rounded-card bg-card px-5 py-4">
            <Link href={`/t/${item.address}`} className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{item.symbol}</span>
                <span className="block text-[13px] text-muted">
                  {usd(item.price)} <span className={TONE[direction(item.change24h)]}>{percent(item.change24h)}</span>, {(exitLevel(item.liquidity)?.label ?? "No pool data").toLowerCase()}
                </span>
              </span>
              <span className={`shrink-0 text-right font-bold ${VERDICT_TONE[item.verdict.level]}`}>
                {item.verdict.label}
                <span className="block text-[12px] font-normal text-muted">risk {item.verdict.score} of 100</span>
              </span>
            </Link>
            {item.flagged.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No check raised a flag.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {item.flagged.map((c) => (
                  <li key={c.id} className="flex gap-2">
                    <span aria-hidden="true" className={c.status === "bad" ? "text-down" : "text-caution"}><Mark status={c.status} /></span>
                    <span>
                      <span className="font-semibold">{c.title}.</span> {c.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ) : (
          <li key={item.address} className="rounded-card bg-card px-5 py-4 text-sm text-muted">
            <span className="font-mono">{shortAddress(item.address)}</span> has no data at CoinGecko right now.
          </li>
        ),
      )}
    </ul>
  );
}

const KEYS = [
  { what: "Jump to search from any page", keys: ["Ctrl", "K"] },
  { what: "Jump to search, when not typing", keys: ["/"] },
  { what: "Move through a list of matches", keys: ["Up", "Down"] },
  { what: "Open the highlighted match", keys: ["Enter"] },
  { what: "Close a list or a sheet", keys: ["Esc"] },
];
const UNITS = { minutes: 1, hours: 60, days: 1440 } as const;
type Unit = keyof typeof UNITS;

export function SettingsForm() {
  const settings = useSettings();
  const { vault, lock, rearm, lockAt } = useWallet();
  const [draft, setDraft] = useState<{ amount: string; unit: Unit; buy: string; presets: string[]; slippage: number; theme: "system" | "light" | "dark" } | null>(null);
  const [saved, setSaved] = useState(false);

  const stored = (() => {
    const m = settings.lockMinutes;
    const unit: Unit = m % 1440 === 0 ? "days" : m % 60 === 0 ? "hours" : "minutes";
    return { amount: String(m / UNITS[unit]), unit, buy: String(settings.buyUsd), presets: settings.buyPresets.map(String), slippage: settings.slippageBps, theme: settings.theme };
  })();
  const form = draft ?? stored;
  const minutes = Math.round(Number(form.amount) * UNITS[form.unit]);
  const buy = Number(form.buy);
  const presets = form.presets.map(Number);
  const valid = minutes >= 1 && minutes <= 43_200 && buy > 0 && presets.every((n) => n > 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      <form
        id="lock"
        className="rounded-card bg-card p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          writeSettings({ lockMinutes: minutes, buyUsd: buy, buyPresets: presets, slippageBps: form.slippage, theme: form.theme });
          rearm();
          setDraft(null);
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }}
      >
        <h2 className="font-semibold">Auto-lock for saved wallets</h2>
        <p className="mt-1 text-sm text-muted">
          After you enter your password, wallets saved on this device stay unlocked for this long, even if you reload or close the tab. Each swap or send starts the count again.
        </p>
        <div className="mt-3 flex gap-2">
          <label className="flex-1 text-sm font-medium">
            Stay unlocked for
            <input inputMode="decimal" value={form.amount} onChange={(e) => setDraft({ ...form, amount: e.target.value.replace(/[^0-9.]/g, "").slice(0, 6) })} className={`${INPUT} mt-1`} />
          </label>
          <label className="flex-1 text-sm font-medium">
            Unit
            <select value={form.unit} onChange={(e) => setDraft({ ...form, unit: e.target.value as Unit })} className={`${INPUT} mt-1`}>
              <option value="minutes">minutes</option>
              <option value="hours">hours</option>
              <option value="days">days</option>
            </select>
          </label>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {[15, 30, 60, 240, 1440].map((m) => (
            <button key={m} type="button" onClick={() => setDraft({ ...form, amount: String(m % 1440 === 0 ? m / 1440 : m % 60 === 0 ? m / 60 : m), unit: m % 1440 === 0 ? "days" : m % 60 === 0 ? "hours" : "minutes" })} className="press min-h-10 rounded-full bg-raised px-4 text-sm font-semibold">
              {describeMinutes(m)}
            </button>
          ))}
        </div>
        {!valid && <p className="mt-2 text-sm text-down">Pick a time between 1 minute and 30 days, and buy amounts above zero.</p>}
        <p className="mt-2 text-sm text-muted">A longer time is more convenient and less safe: anyone who can use this browser while it is unlocked can sign with your saved wallets.</p>

        <h2 id="buy-size" className="mt-6 font-semibold">Starting buy amount</h2>
        <label className="mt-1 block text-sm font-medium">
          US dollars the buy form starts with
          <input inputMode="decimal" value={form.buy} onChange={(e) => setDraft({ ...form, buy: e.target.value.replace(/[^0-9.]/g, "").slice(0, 8) })} className={`${INPUT} mt-1`} />
        </label>

        <fieldset className="mt-3">
          <legend className="text-sm font-medium">The four quick amounts on the buy form (US dollars)</legend>
          <div className="mt-1 grid grid-cols-4 gap-2">
            {form.presets.map((value, i) => (
              <input
                key={i}
                inputMode="decimal"
                aria-label={`Quick amount ${i + 1}`}
                value={value}
                onChange={(e) => setDraft({ ...form, presets: form.presets.map((v, j) => (j === i ? e.target.value.replace(/[^0-9.]/g, "").slice(0, 7) : v)) })}
                className={INPUT}
              />
            ))}
          </div>
        </fieldset>

        <h2 id="slippage" className="mt-6 font-semibold">Starting slippage</h2>
        <p className="mt-1 text-sm text-muted">A swap is cancelled if the price moves against you by more than this. You can still change it on each swap.</p>
        <div role="group" aria-label="Starting slippage" className="mt-2 grid grid-cols-4 gap-2">
          {[50, 100, 200, 500].map((bps) => (
            <button key={bps} type="button" aria-pressed={form.slippage === bps} onClick={() => setDraft({ ...form, slippage: bps })} className={`press min-h-11 rounded-full font-semibold ${form.slippage === bps ? "bg-text text-canvas" : "bg-raised"}`}>
              {bps / 100}%
            </button>
          ))}
        </div>

        <h2 id="theme" className="mt-6 font-semibold">Theme</h2>
        <p className="mt-1 text-sm text-muted">Auto uses the light or dark setting of your phone or computer.</p>
        <div role="group" aria-label="Theme" className="mt-2 grid grid-cols-3 gap-2">
          {(["system", "light", "dark"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={form.theme === t} onClick={() => setDraft({ ...form, theme: t })} className={`press min-h-11 rounded-full px-3 font-semibold ${form.theme === t ? "bg-text text-canvas" : "bg-raised"}`}>
              {t === "system" ? "Auto" : t === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>

        <button type="submit" disabled={!valid} className={`${BTN} mt-5 w-full bg-brand text-white disabled:opacity-50`}>
          {saved ? "Saved" : "Save settings"}
        </button>
        <p className="mt-2 text-sm text-muted" aria-live="polite">
          Now: unlocked for {describeMinutes(settings.lockMinutes)} after each password entry, buy form starts at ${settings.buyUsd}.
        </p>
      </form>

      <div className="flex flex-col gap-4">
        <section id="lock-now" className="rounded-card bg-card p-5">
          <h2 className="font-semibold">Lock state</h2>
          <p className="mt-1 text-sm text-muted">
            {vault === "open"
              ? `Saved wallets are unlocked${lockAt ? ` until ${new Date(lockAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}` : ""}.`
              : vault === "locked"
                ? "Saved wallets are locked. Unlock them on the Wallet page."
                : "You have no wallet saved on this device yet."}
          </p>
          {vault === "open" && (
            <button type="button" onClick={lock} className={`${BTN} mt-3 w-full bg-raised`}>
              Lock now
            </button>
          )}
          <Link href="/profile#wallets" className="mt-2 flex min-h-11 items-center font-semibold text-brand-text">
            Open Wallet
          </Link>
        </section>

        <Prefs />
        <DeviceData />
        {/* Keyboard shortcuts mean nothing on a touch screen, so a phone does not show them. */}
        <section aria-labelledby="keys-title" className="rounded-card bg-card p-5 pointer-coarse:hidden">
          <h2 id="keys-title" className="font-semibold">On a keyboard</h2>
          <dl className="mt-2 text-sm">
            {KEYS.map((k) => (
              <div key={k.what} className="flex min-h-10 items-center justify-between gap-3 border-b border-line last:border-b-0">
                <dt className="text-muted">{k.what}</dt>
                <dd className="flex shrink-0 gap-1">
                  {k.keys.map((key) => (
                    <kbd key={key} className="rounded-md bg-raised px-2 py-1 font-sans text-[13px] font-semibold">{key}</kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
