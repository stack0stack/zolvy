import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CoinChart } from "@/components/coin-chart";
import { ShareButton } from "@/components/small";
import { SwapPanel } from "@/components/swap-panel";
import { Toc } from "@/components/toc";
import { getSolPrice } from "@/lib/coingecko";
import { direction, percent, usd, usdCompact } from "@/lib/format";
import { shareMeta } from "@/lib/site";
import { getCoinDetail, getCoinMarkets, wrappedOnSolana, type CoinDetail } from "@/lib/markets";
import { getToken } from "@/lib/onchain";
import { DidNotLoad } from "@/components/did-not-load";
import { GoTo } from "@/components/go-to";
import { PoweredBy } from "@/components/powered-by";

type Props = PageProps<"/c/[id]">;
const valid = (id: string) => /^[a-z0-9-]{1,80}$/.test(id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const coin = valid(id) ? await getCoinDetail(id).catch(() => null) : null;
  if (!coin) return { title: "Coin not found" };
  // A coin that lives on Solana is shown on its token page, so search engines are pointed there.
  const description = `${coin.name} is ${usd(coin.price)}, ${percent(coin.h24)} in 24 hours. Market cap ${usdCompact(coin.marketCap)}.`;
  if (coin.solanaAddress) {
    const title = `${coin.name} (${coin.symbol}) on Solana`;
    return { title, description, alternates: { canonical: `/t/${coin.solanaAddress}` }, ...shareMeta(`${title} | Zolvy`, description, "/opengraph-image") };
  }
  const title = `${coin.name} (${coin.symbol}) price today`;
  return { title, description, ...shareMeta(`${title} | Zolvy`, description, "/opengraph-image") };
}

/** A spot coin, laid out like a trading screen. Coins that live on Solana go straight to their token page. */
export default function Page({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <Suspense fallback={<div className="skeleton h-[560px] w-full rounded-[14px]" aria-label="Loading coin" />}>
        <Coin params={params} />
      </Suspense>
    </main>
  );
}

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;
const count = (v: number | null) => (v == null ? "No data" : v.toLocaleString("en-US", { maximumFractionDigits: 0 }));

async function Coin({ params }: { params: Props["params"] }) {
  const { id } = await params;
  const coin = valid(id) ? await getCoinDetail(id).catch(() => null) : null;
  // The token page has the checks and the swap. The hop keeps a skeleton on screen, so it never shows a blank page.
  if (coin?.solanaAddress) return <GoTo href={`/t/${coin.solanaAddress}`} />;
  if (!coin) {
    return (
      <div className="rounded-card bg-card p-5">
        <h1 className="font-display text-xl font-bold">Coin not found</h1>
        <p className="mt-2 text-muted">CoinGecko does not know this coin.</p>
        <Link href="/markets" className="press mt-4 inline-flex min-h-12 items-center rounded-full bg-raised px-6 font-semibold">Back to spot coins</Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-card bg-card px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-raised font-semibold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {coin.image ? <img src={coin.image} alt="" width={40} height={40} className="size-10 object-cover" /> : coin.symbol.slice(0, 1)}
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold tracking-tight">{coin.symbol}/USD</h1>
            <p className="truncate text-[13px] text-muted">{coin.name}{coin.rank ? `, rank ${coin.rank}` : ""}</p>
          </div>
        </div>
        {/* Neutral like the token page: only the change is coloured, so a falling price does not read as a warning. */}
        <p className="font-display text-2xl font-bold tracking-tight [overflow-wrap:anywhere]">{usd(coin.price)}</p>
        <dl className="order-last flex w-full gap-x-6 overflow-x-auto pb-1 text-sm lg:order-none lg:w-auto lg:flex-1 lg:pb-0">
          <Strip label="24h change" value={percent(coin.h24)} tone={TONE[direction(coin.h24)]} />
          <Strip label="24h high" value={usd(coin.high24h)} />
          <Strip label="24h low" value={usd(coin.low24h)} />
          <Strip label="24h volume" value={usdCompact(coin.volume)} />
          <Strip label="Market cap" value={usdCompact(coin.marketCap)} />
        </dl>
        <ShareButton title={`${coin.name} price`} />
      </header>

      <Toc items={[{ id: "chart", label: "Chart" }, { id: "markets", label: "Order book depth" }, { id: "swap", label: "Trade" }, { id: "numbers", label: "Numbers" }, { id: "supply", label: "Supply" }, { id: "about", label: "About" }]} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start xl:grid-cols-[minmax(0,1fr)_340px_360px]">
        <CoinChart id={coin.id} />
        <Suspense fallback={<div className="skeleton h-[520px] w-full rounded-[14px] lg:col-start-1 xl:col-start-2 xl:row-start-1" aria-label="Loading markets" />}>
          <Markets id={coin.id} />
        </Suspense>
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 xl:col-start-3 xl:row-span-1">
          <Suspense fallback={<div className="skeleton h-72 w-full rounded-[14px]" aria-label="Loading trade panel" />}>
            <Trade coin={coin} />
          </Suspense>
        </div>
      </div>

      <dl id="numbers" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="If every coin existed" value={usdCompact(coin.fdv)} />
        <Stat label="7 days" value={percent(coin.d7)} tone={TONE[direction(coin.d7)]} />
        <Stat label="30 days" value={percent(coin.d30)} tone={TONE[direction(coin.d30)]} />
        <Stat label="1 year" value={percent(coin.y1)} tone={TONE[direction(coin.y1)]} />
        <Stat label="Highest price ever" value={`${usd(coin.ath)}${coin.athDate ? ` (${coin.athDate.slice(0, 10)})` : ""}`} />
        <Stat label="From its highest" value={percent(coin.athChange)} tone={TONE[direction(coin.athChange)]} />
        <Stat label="Lowest price ever" value={usd(coin.atl)} />
        <Stat label="Started" value={coin.genesis ?? "No data"} />
      </dl>
      <dl id="supply" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Coins in circulation" value={count(coin.circulating)} />
        <Stat label="Coins created so far" value={count(coin.totalSupply)} />
        <Stat label="Most that can ever exist" value={coin.maxSupply == null ? "No limit set" : count(coin.maxSupply)} />
      </dl>
      <section id="about" className="rounded-card bg-card p-5">
        <h2 className="font-semibold">About {coin.name}</h2>
        {coin.categories.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {coin.categories.map((c) => (
              <li key={c} className="rounded-full bg-raised px-3 py-1 text-[13px]">{c}</li>
            ))}
          </ul>
        )}
        <p className="mt-3 line-clamp-[12] text-[15px] whitespace-pre-line text-muted">{coin.description ?? "CoinGecko has no description for this coin."}</p>
        {coin.homepage && (
          <a href={coin.homepage} target="_blank" rel="noopener" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-text underline underline-offset-2">Official website</a>
        )}
      </section>
      <p className="text-sm text-muted"><PoweredBy /></p>
    </div>
  );
}

/** Where the coin trades, with how deep each exchange's order book is around the price. */
async function Markets({ id }: { id: string }) {
  const rows = await getCoinMarkets(id).catch(() => null);
  const max = Math.max(1, ...(rows ?? []).flatMap((r) => [r.depthUp ?? 0, r.depthDown ?? 0]));
  return (
    <section id="markets" aria-labelledby="markets-title" className="rounded-card bg-card px-4 py-3 lg:col-start-1 xl:col-start-2 xl:row-start-1">
      <h2 id="markets-title" className="font-semibold">Order book depth</h2>
      <p className="text-[13px] text-muted">Per exchange: the dollars it takes to push the price 2% down (red) or 2% up (green). Longer bars mean a deeper book.</p>
      {!rows && <DidNotLoad className="py-4">Markets did not load.</DidNotLoad>}
      {rows && rows.length === 0 && <p className="py-4 text-muted">No exchange data for this coin.</p>}
      <ul className="mt-2 max-h-[470px] overflow-y-auto">
        {rows?.map((r, i) => (
          <li key={`${r.exchange}-${r.pair}-${i}`} className="border-b border-line py-2 text-[13px] last:border-b-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate">
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-2 hover:underline">{r.exchange}</a>
                ) : (
                  <span className="font-semibold">{r.exchange}</span>
                )}{" "}
                <span className="text-muted">{r.pair}</span>
              </span>
              <span className="shrink-0 font-semibold">{usd(r.price)}</span>
            </div>
            <div aria-hidden="true" className="mt-1 grid grid-cols-2 gap-px">
              <span className="flex h-1.5 justify-end overflow-hidden rounded-l-full bg-raised">
                <i className="grow-x h-full origin-right bg-down" style={{ width: `${((r.depthDown ?? 0) / max) * 100}%`, transformOrigin: "right" }} />
              </span>
              <span className="flex h-1.5 overflow-hidden rounded-r-full bg-raised">
                <i className="grow-x h-full bg-up" style={{ width: `${((r.depthUp ?? 0) / max) * 100}%` }} />
              </span>
            </div>
            <div className="mt-1 flex justify-between gap-2 text-[12px]">
              <span className="text-down">-2% {usdCompact(r.depthDown)}</span>
              <span className="text-up">+2% {usdCompact(r.depthUp)}</span>
            </div>
            <p className="text-[12px] text-muted">
              Spread {r.spreadPct != null ? `${r.spreadPct.toFixed(2)}%` : "not known"}, {usdCompact(r.volumeUsd)} traded in 24h
            </p>
          </li>
        ))}
      </ul>
      <p className="pt-2 text-[12px] text-muted"><PoweredBy /> Zolvy is not connected to these exchanges.</p>
    </section>
  );
}

async function Trade({ coin }: { coin: CoinDetail }) {
  const wrapped = wrappedOnSolana(coin.id);
  if (!wrapped) {
    return (
      <section id="swap" className="rounded-card bg-card p-5">
        <h2 className="font-semibold">Trade</h2>
        <p className="mt-1 text-sm text-muted">
          {coin.name} does not live on Solana, so it cannot be swapped inside Zolvy. The exchanges under &quot;Order book depth&quot; trade it. Tokens on Solana get a full check and a swap panel here.
        </p>
        <Link href="/markets" className="press mt-4 flex min-h-12 items-center justify-center rounded-full bg-raised font-semibold">Browse Solana coins</Link>
      </section>
    );
  }
  const [token, solPrice] = await Promise.all([getToken(wrapped.address).catch(() => null), getSolPrice().catch(() => null)]);
  if (!token) return <DidNotLoad className="rounded-card bg-card p-5 text-muted">The Solana version of {coin.name} did not load.</DidNotLoad>;
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-card bg-card p-4 text-sm">
        On Solana, {coin.name} trades as <Link href={`/t/${wrapped.address}`} className="font-semibold text-brand-text underline underline-offset-2">{wrapped.symbol}</Link>, a wrapped version that follows its price.
        The swap below buys or sells {wrapped.symbol}.
      </p>
      <SwapPanel token={{ address: token.address, symbol: token.symbol, decimals: token.decimals }} solPrice={solPrice} />
    </div>
  );
}

function Strip({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="shrink-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className={`font-semibold whitespace-nowrap ${tone}`}>{value}</dd>
    </div>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-card bg-card p-3">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`mt-0.5 font-semibold break-words ${tone}`}>{value}</dd>
    </div>
  );
}
