"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { Check, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { isAddress } from "@/lib/address";
import { percent, shortAddress, usd, usdCompact } from "@/lib/format";
import { useStoredList } from "@/lib/store";
import type { Verdict } from "@/lib/checks";
import type { HotTrader, WalletTrade } from "@/lib/traders";
import { StickySide } from "./sticky-side";
import { WalletAvatar } from "./wallet-avatar";
import { useWallet } from "./wallet-provider";
import { useWatchlist } from "./watchlist";
import { getJson } from "@/lib/get-json";
import { StillTrying, useLoad } from "./use-load";
import { PoweredBy } from "@/components/powered-by";

export type Followed = { address: string; name: string; tag?: string };
export const TAGS = ["Memecoins", "Careful", "Friends", "Mine"] as const;
export type CopyRecord = { at: string; token: string; symbol: string; side: "buy" | "sell"; from: string; signature: string; traderPrice?: number; myPrice?: number };

export const FOLLOW_LIMIT = 10;
const FOLLOWS = "zolvy.follows.v1";
const COPIES = "zolvy.copies.v1";

export function useFollows() {
  const { list, update, ready } = useStoredList<Followed>(FOLLOWS, FOLLOW_LIMIT);
  const toggle = (address: string, name?: string) =>
    update((current) =>
      current.some((f) => f.address === address) ? current.filter((f) => f.address !== address) : [{ address, name: (name ?? `Trader ${shortAddress(address)}`).slice(0, 24) }, ...current],
    );
  const rename = (address: string, name: string) => update((current) => current.map((f) => (f.address === address ? { ...f, name: name.slice(0, 24) } : f)));
  const setTag = (address: string, tag: string) => update((current) => current.map((f) => (f.address === address ? { ...f, tag: tag || undefined } : f)));
  return { follows: list, toggle, rename, setTag, ready };
}

export function useCopyLog() {
  const { list, update, ready } = useStoredList<CopyRecord>(COPIES, 40);
  return { copies: list, ready, add: (record: CopyRecord) => update((current) => [record, ...current]) };
}

/**
 * Follow, and once followed: a "Followed" mark next to its own Unfollow button, so the state and the
 * way out are both on screen. A name can be passed for wallets that have a known one.
 */
export function FollowButton({ address, name, small = false }: { address: string; name?: string; small?: boolean }) {
  const { follows, toggle, ready } = useFollows();
  const on = follows.some((f) => f.address === address);
  const full = !on && follows.length >= FOLLOW_LIMIT;
  const size = small ? "min-h-9 px-3 text-sm" : "min-h-11 px-4";
  // Until the follow list has been read, the button cannot know which way it points.
  if (!ready) return <span aria-hidden="true" className={`skeleton block shrink-0 rounded-full ${small ? "min-h-9 w-[84px]" : "min-h-11 w-[104px]"}`} />;
  if (on) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5">
        <span className={`pop-in inline-flex items-center gap-1 rounded-full bg-up/15 font-semibold text-up ${small ? "min-h-9 px-2.5 text-[13px]" : "min-h-11 px-3.5"}`}>
          <Check aria-hidden="true" className="size-4" />
          Followed
        </span>
        <button type="button" onClick={() => toggle(address)} aria-label={`Unfollow ${name ?? shortAddress(address)}`} className={`press rounded-full bg-raised font-semibold ${small ? "min-h-9 px-2.5 text-[13px]" : "min-h-11 px-3.5"}`}>
          Unfollow
        </button>
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={full}
      title={full ? `You can follow up to ${FOLLOW_LIMIT} traders. Unfollow one first.` : undefined}
      onClick={() => toggle(address, name)}
      className={`press inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand font-semibold text-white disabled:opacity-50 ${size}`}
    >
      <UserPlus aria-hidden="true" className="size-4" />
      Follow
    </button>
  );
}

function ago(iso: string, now: number): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** The tokens held by the user's wallets (first four wallets), so trade lists can mark them. */
function useHeldMints(): Set<string> {
  const { entries } = useWallet();
  const key = entries.slice(0, 4).map((e) => e.address).join(",");
  const [state, setState] = useState<{ key: string; mints: string[] } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    Promise.all(
      key.split(",").map((address) =>
        getJson(`/api/portfolio?address=${address}`)
          .then((json: { holdings: { address: string }[] }) => json.holdings.map((h) => h.address))
          .catch(() => [] as string[]),
      ),
    ).then((lists) => {
      if (!cancelled) setState({ key, mints: lists.flat() });
    });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return new Set(state && state.key === key ? state.mints : []);
}

/** One trade, with a Copy button that opens the same swap after the token check. */
function TradeRow({ trade, showWallet, follow, names, now, index, tag }: { trade: WalletTrade; showWallet: boolean; follow: boolean; names: Map<string, string>; now: number; index: number; tag: string | null }) {
  const lag = trade.priceThen && trade.priceNow ? ((trade.priceNow - trade.priceThen) / trade.priceThen) * 100 : null;
  return (
    <li className="anim-in flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line py-2.5 last:border-b-0" style={{ "--i": index % 15 } as React.CSSProperties}>
      {showWallet ? (
        <Link href={`/w/${trade.wallet}`} aria-label={`Open trader ${shortAddress(trade.wallet)}`}>
          <WalletAvatar address={trade.wallet} />
        </Link>
      ) : (
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-sm font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {trade.image ? <img src={trade.image} alt="" width={36} height={36} loading="lazy" className="size-9 object-cover" /> : trade.symbol.slice(0, 1)}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate">
          <span className={`font-semibold ${trade.side === "buy" ? "text-up" : "text-down"}`}>{trade.side === "buy" ? "Bought" : "Sold"}</span>{" "}
          <Link href={`/t/${trade.token}`} className="font-semibold underline-offset-2 hover:underline">
            {trade.symbol}
          </Link>{" "}
          <span className="font-semibold">{usd(trade.usd)}</span>
          {tag && <span className="ml-2 rounded-md bg-raised px-1.5 py-0.5 text-[11px] font-semibold text-brand-text">{tag}</span>}
        </p>
        <p className="truncate text-[13px] text-muted">
          {showWallet && (
            <>
              <Link href={`/w/${trade.wallet}`} className="underline-offset-2 hover:underline">
                {names.get(trade.wallet) ?? <span className="font-mono">{shortAddress(trade.wallet)}</span>}
              </Link>
              ,{" "}
            </>
          )}
          <time dateTime={trade.at}>{now ? ago(trade.at, now) : trade.at.slice(11, 16) + " UTC"}</time>
          {lag != null && (
            <>
              ,{" "}
              <span title="How far the price has moved since this trade" className={`whitespace-nowrap ${Math.abs(lag) < 0.05 ? "" : lag > 0 ? "text-up" : "text-down"}`}>
                {percent(lag)} since
              </span>
            </>
          )}
        </p>
      </div>
      {/* With two actions a phone has no room beside the text, so they take a line of their own under it and the trade stays readable. */}
      <div className={`flex shrink-0 flex-wrap items-center gap-2 ${follow ? "w-full pl-12 sm:w-auto sm:pl-0" : ""}`}>
        {follow && <FollowButton address={trade.wallet} small />}
        <Link
          href={`/t/${trade.token}?copy=${trade.side}&from=${trade.wallet}${trade.usd ? `&usd=${Math.round(trade.usd * 100) / 100}` : ""}${trade.priceThen ? `&then=${trade.priceThen}` : ""}#swap`}
          className={`press flex shrink-0 items-center rounded-full bg-raised px-4 text-sm font-semibold ${follow ? "min-h-9 sm:min-h-10" : "min-h-10"}`}
          aria-label={`Copy this ${trade.side} of ${trade.symbol}`}
        >
          Copy
        </Link>
      </div>
    </li>
  );
}

/** A list of trades. With showWallet each row leads with the trader's picture; with follow it also offers Follow. Labels are public names for wallets. */
export function TradeList({ trades, showWallet = false, follow = false, filters = false, labels }: { trades: WalletTrade[]; showWallet?: boolean; follow?: boolean; filters?: boolean; labels?: Record<string, string> }) {
  const { follows } = useFollows();
  const [now, setNow] = useState(0);
  const [side, setSide] = useState<"all" | "buy" | "sell">("all");
  const [min, setMin] = useState(0);
  const [shown, setShown] = useState(15);
  const [hideRisky, setHideRisky] = useState(false);
  const [verdicts, setVerdicts] = useState<Record<string, Verdict["level"] | null>>({});
  const { list: watched } = useWatchlist();
  const held = useHeldMints();
  const unknown = hideRisky ? [...new Set(trades.map((t) => t.token))].filter((a) => !(a in verdicts)).slice(0, 12).join(",") : "";
  useEffect(() => {
    if (!unknown) return;
    let cancelled = false;
    getJson(`/api/checks?addresses=${unknown}`)
      .then((json: { items: { address: string; found: boolean; verdict?: Verdict }[] }) => {
        if (cancelled) return;
        setVerdicts((prev) => ({ ...prev, ...Object.fromEntries(unknown.split(",").map((a) => [a, null])), ...Object.fromEntries(json.items.map((i) => [i.address, i.verdict?.level ?? null])) }));
      })
      .catch(() => {
        if (!cancelled) setVerdicts((prev) => ({ ...prev, ...Object.fromEntries(unknown.split(",").map((a) => [a, null])) }));
      });
    return () => {
      cancelled = true;
    };
  }, [unknown]);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  // A name the user gave a wallet wins over a public label.
  const names = new Map([...Object.entries(labels ?? {}), ...follows.map((f) => [f.address, f.name] as [string, string])]);
  if (trades.length === 0) return <p className="py-4 text-muted">No recent token trades.</p>;
  const passing = trades.filter((t) => (side === "all" || t.side === side) && (t.usd ?? 0) >= min && !(hideRisky && verdicts[t.token] === "walk"));
  const tagOf = (token: string) => (held.has(token) ? "You hold this" : watched.some((w) => w.address === token) ? "Watching" : null);
  return (
    <>
      {filters && (
        <div className="flex flex-wrap items-center gap-2 py-2">
          <div role="group" aria-label="Show" className="flex gap-1 rounded-full bg-raised p-1">
            {(["all", "buy", "sell"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={side === v} onClick={() => setSide(v)} className={`press min-h-9 rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors ${side === v ? "bg-card" : "text-muted"}`}>
                {v === "all" ? "All" : v === "buy" ? "Buys" : "Sells"}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Smallest trade to show" className="flex max-w-full gap-1 rounded-full bg-raised p-1">
            {[0, 100, 1000, 10000].map((v) => (
              <button key={v} type="button" aria-pressed={min === v} onClick={() => setMin(v)} className={`press min-h-9 rounded-full px-2.5 text-sm font-semibold whitespace-nowrap transition-colors sm:px-3 ${min === v ? "bg-card" : "text-muted"}`}>
                {v === 0 ? "Any size" : v >= 1000 ? `$${v / 1000}K+` : `$${v}+`}
              </button>
            ))}
          </div>
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={hideRisky} onChange={(e) => setHideRisky(e.target.checked)} className="size-5" />
            Hide tokens that fail the check
          </label>
        </div>
      )}
      {passing.length === 0 && <p className="py-4 text-muted">No trade matches these filters.</p>}
      <ul>
        {passing.slice(0, shown).map((t, i) => (
          <TradeRow key={t.id} trade={t} showWallet={showWallet} follow={follow} names={names} now={now} index={i} tag={tagOf(t.token)} />
        ))}
      </ul>
      {passing.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + 15)} className="flex min-h-12 w-full items-center justify-center border-t border-line font-semibold text-brand-text">
          More ({passing.length - shown} left)
        </button>
      )}
    </>
  );
}

/** Follow any wallet by pasting its address: your own second wallet, a friend, or one you saw trading. */
export function AddTrader() {
  const { follows, toggle } = useFollows();
  const [text, setText] = useState("");
  const address = text.trim();
  const valid = isAddress(address);
  const already = follows.some((f) => f.address === address);
  const full = follows.length >= FOLLOW_LIMIT;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || already || full) return;
        toggle(address);
        setText("");
      }}
    >
      <label htmlFor="add-trader" className="text-sm font-medium">
        Add a wallet by address
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="add-trader"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Paste a Solana address"
          className="min-h-11 min-w-0 flex-1 rounded-[14px] border border-line bg-canvas px-3 font-mono text-base outline-none focus-visible:border-brand-text"
        />
        <button type="submit" disabled={!valid || already || full} className="press min-h-11 shrink-0 rounded-full bg-brand px-4 font-semibold text-white disabled:opacity-50">
          Follow
        </button>
      </div>
      {address.length >= 32 && !valid && <p className="mt-1 text-sm text-down">That does not look like a Solana address.</p>}
      {already && <p className="mt-1 text-sm text-muted">You already follow this wallet.</p>}
      {full && <p className="mt-1 text-sm text-muted">You follow {FOLLOW_LIMIT} wallets, which is the most. Unfollow one first.</p>}
    </form>
  );
}

/** Hot traders offered when the follow list is still short. */
function Suggestions() {
  const [rows, setRows] = useState<HotTrader[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getJson("/api/hot-traders")
      .then((json: { traders: HotTrader[] }) => {
        if (!cancelled) setRows(json.traders);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!rows) return <div className="skeleton h-40 w-full" aria-label="Loading suggestions" />;
  if (rows.length === 0) return <p className="text-sm text-muted">No suggestions right now.</p>;
  return (
    <ul>
      {rows.map((t) => (
        <li key={t.wallet} className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
          <WalletAvatar address={t.wallet} size={32} />
          <Link href={`/w/${t.wallet}`} className="min-w-0 flex-1">
            <span className="block font-mono text-sm">{shortAddress(t.wallet)}</span>
            <span className="block truncate text-[12px] text-muted">
              {usdCompact(t.volumeUsd)} in {t.trades} trades: {t.tokens.slice(0, 2).join(", ")}
            </span>
          </Link>
          <FollowButton address={t.wallet} small />
        </li>
      ))}
    </ul>
  );
}

/** Live prices of the tokens in the copy record, to say whether each buy is above or below the reader's entry. */
function useCopyPrices(copies: CopyRecord[]): { prices: Record<string, number>; judged: number; ahead: number } {
  const key = [...new Set(copies.filter((c) => c.myPrice).map((c) => c.token))].slice(0, 30).join(",");
  const [state, setState] = useState<{ key: string; prices: Record<string, number> } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    getJson(`/api/prices?addresses=${key}`)
      .then((json: { prices: Record<string, { price: number | null }> }) => {
        if (!cancelled) setState({ key, prices: Object.fromEntries(Object.entries(json.prices).filter(([, v]) => v.price != null).map(([k, v]) => [k, v.price as number])) });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [key]);
  const prices = state && state.key === key ? state.prices : {};
  const buys = copies.filter((c) => c.side === "buy" && c.myPrice && prices[c.token] != null);
  return { prices, judged: buys.length, ahead: buys.filter((c) => prices[c.token] > (c.myPrice as number)).length };
}

type Feed = { status: "loading" } | { status: "ok"; trades: WalletTrade[]; stale: boolean } | { status: "trying"; retry: () => void };

/**
 * The followed wallets' trades, read again every 30 seconds. A failed read never empties the list:
 * the last one stays, marked stale, and the read is tried again by itself.
 */
function useFeed(addresses: string): Feed {
  const { data, failed, retry } = useLoad<{ trades: WalletTrade[] }>(addresses ? `/api/wallet-trades?addresses=${addresses}` : null, 30_000);
  if (data) return { status: "ok", trades: data.trades, stale: failed > 0 };
  return failed > 0 ? { status: "trying", retry } : { status: "loading" };
}

type Shared = { token: string; symbol: string; image: string | null; wallets: string[]; usd: number };

/** Tokens that two or more wallets bought in the 24 hours before the newest trade in the list. */
function boughtTogether(trades: WalletTrade[]): Shared[] {
  if (trades.length === 0) return [];
  const since = Date.parse(trades[0].at) - 86_400_000;
  const byToken = new Map<string, Shared>();
  for (const t of trades) {
    if (t.side !== "buy" || Date.parse(t.at) < since) continue;
    const row = byToken.get(t.token) ?? { token: t.token, symbol: t.symbol, image: t.image, wallets: [], usd: 0 };
    if (!row.wallets.includes(t.wallet)) row.wallets.push(t.wallet);
    row.usd += t.usd ?? 0;
    byToken.set(t.token, row);
  }
  return [...byToken.values()].filter((r) => r.wallets.length >= 2).sort((a, b) => b.wallets.length - a.wallets.length || b.usd - a.usd);
}

type Overlap = { address: string; symbol: string; holders: { wallet: string; valueUsd: number }[]; totalUsd: number };

/** What the followed wallets have in common: tokens several of them bought in the last day, and tokens several of them hold. */
function InCommon({ follows, trades }: { follows: Followed[]; trades: WalletTrade[] | null }) {
  const key = follows.map((f) => f.address).join(",");
  const held = useLoad<{ tokens: Overlap[]; waiting: number }>(follows.length >= 2 ? `/api/overlap?addresses=${key}` : null);
  const waiting = held.data?.waiting ?? 0;
  const askAgain = held.retry;
  // Some wallets take CoinGecko ten seconds or more. Their holdings are fetched in the background, so ask again shortly.
  useEffect(() => {
    if (waiting === 0) return;
    const timer = setTimeout(askAgain, 8_000);
    return () => clearTimeout(timer);
  }, [waiting, askAgain, held.data]);

  const names = new Map(follows.map((f) => [f.address, f.name]));
  const faces = (wallets: string[]) => (
    <span className="flex shrink-0 -space-x-1.5">
      {wallets.slice(0, 4).map((w) => (
        <span key={w} title={names.get(w) ?? shortAddress(w)} className="rounded-full ring-2 ring-card">
          <WalletAvatar address={w} size={22} />
        </span>
      ))}
    </span>
  );

  if (follows.length < 2) {
    return (
      <section id="common" aria-labelledby="common-title" className="rounded-card bg-card px-5 py-4">
        <h2 id="common-title" className="flex items-center gap-2 font-semibold">
          <Users aria-hidden="true" className="size-[18px] text-muted" />
          What they have in common
        </h2>
        <p className="mt-1 text-sm text-muted">Follow two wallets or more and this shows the tokens several of them bought in the last day, and the tokens several of them hold.</p>
      </section>
    );
  }
  const together = trades ? boughtTogether(trades) : null;
  const current = held.data;
  return (
    <section id="common" aria-labelledby="common-title" className="rounded-card bg-card px-5 py-4">
      <h2 id="common-title" className="flex items-center gap-2 font-semibold">
        <Users aria-hidden="true" className="size-[18px] text-brand-text" />
        What they have in common
      </h2>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">Bought by two or more in 24 hours</h3>
          {!together && <div className="skeleton mt-2 h-20 w-full" aria-label="Loading" />}
          {together?.length === 0 && <p className="mt-1 text-sm text-muted">No token was bought by two of them in the last day.</p>}
          <ul>
            {together?.slice(0, 5).map((r) => (
              <li key={r.token} className="anim-in border-b border-line last:border-b-0">
                <Link href={`/t/${r.token}`} className="flex min-h-11 items-center gap-2 py-1.5 text-sm">
                  {faces(r.wallets)}
                  <span className="min-w-0 flex-1 truncate font-semibold">{r.symbol}</span>
                  <span className="shrink-0 text-muted">
                    {r.wallets.length} wallets, {usdCompact(r.usd)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">Held by two or more right now</h3>
          {!current && <div className="skeleton mt-2 h-20 w-full" aria-label="Loading" />}
          {!current && held.failed >= 2 && <StillTrying retry={held.retry} className="mt-2 text-muted">Holdings are slow to arrive.</StillTrying>}
          {current?.tokens.length === 0 && waiting === 0 && <p className="mt-1 text-sm text-muted">They hold nothing in common right now.</p>}
          {current && waiting > 0 && (
            <p role="status" className="mt-1 flex items-center gap-2 text-[13px] text-muted">
              <span aria-hidden="true" className="spinner shrink-0" />
              Still reading {waiting} {waiting === 1 ? "wallet" : "wallets"}. This fills in by itself.
            </p>
          )}
          <ul>
            {current?.tokens.slice(0, 5).map((r) => (
              <li key={r.address} className="anim-in border-b border-line last:border-b-0">
                <Link href={`/t/${r.address}`} className="flex min-h-11 items-center gap-2 py-1.5 text-sm">
                  {faces(r.holders.map((h) => h.wallet))}
                  <span className="min-w-0 flex-1 truncate font-semibold">{r.symbol}</span>
                  <span className="shrink-0 text-muted">
                    {r.holders.length} wallets, {usdCompact(r.totalUsd)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="pt-2 text-[13px] text-muted">Several wallets in one token is a fact about them, not a reason to buy. Read the token&apos;s checks first.</p>
    </section>
  );
}

export type SampleFeed = { trades: WalletTrade[]; labels: Record<string, string> };

/** Followed traders and their merged trade feed. Refreshes every 30 seconds. With nobody followed, the sample feed shows what there is to follow. */
export function CopyDesk({ compact = false, sample }: { compact?: boolean; sample?: SampleFeed }) {
  const { follows, toggle, rename, setTag, ready } = useFollows();
  const { copies } = useCopyLog();
  const feed = useFeed(follows.map((f) => f.address).join(","));
  const [tag, setTagFilter] = useState("");
  const tags = [...new Set(follows.map((f) => f.tag).filter((v): v is string => Boolean(v)))];
  const inTag = tag ? new Set(follows.filter((f) => f.tag === tag).map((f) => f.address)) : null;
  const shownTrades = feed.status === "ok" ? (inTag ? feed.trades.filter((x) => inTag.has(x.wallet)) : feed.trades) : [];
  const priced = useCopyPrices(copies);
  // Opening the desk counts as having seen the new trades.
  const { update: setUnread } = useStoredList<string>("zolvy.unread.v1", 99);
  useEffect(() => {
    if (!compact) setUnread(() => []);
  }, [compact, setUnread]);

  const feedSection = (
    <section id="feed" aria-labelledby="feed-title" className="rounded-card bg-card px-5 py-4">
      <h2 id="feed-title" className="font-semibold">What they are trading</h2>
      {!ready ? (
        <div className="skeleton mt-3 h-48 w-full" aria-label="Loading trades" />
      ) : follows.length === 0 ? (
        sample && sample.trades.length > 0 && !compact ? (
          <>
            <p className="pt-1 pb-2 text-sm text-muted">
              You follow nobody yet, so this is a sample: the latest trades of the wallets on <Link href="/smart" className="font-semibold text-brand-text underline underline-offset-2">Smart money</Link>. Tap Follow on one and this becomes your own feed.
            </p>
            <TradeList trades={sample.trades} showWallet follow labels={sample.labels} />
          </>
        ) : (
          <p className="py-3 text-muted">Follow a wallet and its token buys and sells show up here, each with a Copy button.</p>
        )
      ) : (
        <>
          {feed.status === "loading" && <div className="skeleton mt-3 h-48 w-full" aria-label="Loading trades" />}
          {feed.status === "trying" && (
            <>
              <div className="skeleton mt-3 h-24 w-full" aria-label="Loading trades" />
              <StillTrying retry={feed.retry} className="pt-3 text-muted">Trades are slow to arrive.</StillTrying>
            </>
          )}
          {feed.status === "ok" && feed.stale && <p role="status" className="pt-2 text-[13px] text-muted">The last refresh did not come through, so this is the list from a moment ago. It refreshes by itself.</p>}
          {feed.status === "ok" && tags.length > 0 && !compact && (
            <div role="group" aria-label="Show wallets tagged" className="flex flex-wrap gap-1.5 pt-2">
              {["", ...tags].map((name) => (
                <button key={name || "all"} type="button" aria-pressed={tag === name} onClick={() => setTagFilter(name)} className={`press min-h-9 rounded-full px-3 text-sm font-semibold ${tag === name ? "bg-text text-canvas" : "bg-raised text-muted"}`}>
                  {name || "Everyone"}
                </button>
              ))}
            </div>
          )}
          {feed.status === "ok" && <TradeList trades={compact ? shownTrades.slice(0, 8) : shownTrades} showWallet filters={!compact} />}
        </>
      )}
      <p className="pt-2 text-[13px] text-muted"><PoweredBy /> Copy opens the same swap for you to check and sign. Past trades say little about the next one.</p>
    </section>
  );

  if (compact) return feedSection;

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
      <StickySide className="flex flex-col gap-4">
        <section id="following" aria-labelledby="following-title" className="rounded-card bg-card px-5 py-4">
          <h2 id="following-title" className="font-semibold">
            {ready ? `Following ${follows.length} of ${FOLLOW_LIMIT}` : "Following"}
          </h2>
          {!ready && <div className="skeleton mt-2 h-24 w-full" aria-label="Loading the wallets you follow" />}
          {ready && follows.length === 0 && <p className="mt-1 text-sm text-muted">Nobody yet. Paste an address below or pick from the suggestions.</p>}
          <ul className="mt-1">
            {follows.map((f) => (
              <li key={f.address} className="flex items-center gap-2 border-b border-line py-2">
                <Link href={`/w/${f.address}`} aria-label={`Open ${f.name}`}>
                  <WalletAvatar address={f.address} />
                </Link>
                <div className="min-w-0 flex-1">
                  <input
                    value={f.name}
                    onChange={(e) => rename(f.address, e.target.value)}
                    aria-label={`Name for wallet ${shortAddress(f.address)}`}
                    className="min-h-8 w-full truncate rounded-md bg-transparent font-semibold outline-none focus-visible:bg-raised focus-visible:px-2"
                  />
                  <span className="flex items-center gap-2">
                    <Link href={`/w/${f.address}`} className="font-mono text-[12px] text-brand-text underline underline-offset-2">
                      {shortAddress(f.address)}
                    </Link>
                    <select value={f.tag ?? ""} onChange={(e) => setTag(f.address, e.target.value)} aria-label={`Tag for ${f.name}`} className="min-h-7 rounded-md bg-raised px-1.5 text-[12px] font-semibold pointer-coarse:min-h-9 pointer-coarse:text-base">
                      <option value="">No tag</option>
                      {TAGS.map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </span>
                </div>
                <button type="button" onClick={() => toggle(f.address)} className="press min-h-9 shrink-0 rounded-full bg-raised px-3 text-sm font-semibold">
                  Unfollow
                </button>
              </li>
            ))}
          </ul>
          <div className="pt-3">
            <AddTrader />
          </div>
        </section>

        <section id="suggested" aria-labelledby="suggested-title" className="rounded-card bg-card px-5 py-4">
          <h2 id="suggested-title" className="font-semibold">Active right now</h2>
          <p className="mb-1 text-sm text-muted">Wallets with the most volume in the busiest pools. Bots are left out.</p>
          <Suggestions />
          <Link href="/traders" className="mt-2 flex min-h-11 items-center font-semibold text-brand-text">
            See all traders
          </Link>
        </section>

        <section id="copies" aria-labelledby="copies-title" className="rounded-card bg-card px-5 py-4">
          <h2 id="copies-title" className="font-semibold">Your copies</h2>
          {!ready && <div className="skeleton mt-2 h-12 w-full" aria-label="Loading your copies" />}
          {ready && copies.length === 0 && <p className="mt-1 text-sm text-muted">Trades you copy are listed here with the price the trader paid, the price you paid, and where it stands now. Saved on this device.</p>}
          {copies.length > 0 && (
            <p className="mt-1 text-sm text-muted">
              {copies.length} {copies.length === 1 ? "copy" : "copies"} of {new Set(copies.map((c) => c.from)).size} {new Set(copies.map((c) => c.from)).size === 1 ? "trader" : "traders"}
              {priced.judged > 0 ? `. ${priced.ahead} of ${priced.judged} buys are above your entry now.` : "."}
            </p>
          )}
          <ul className="mt-1">
            {copies.map((c) => {
              const gap = c.traderPrice && c.myPrice ? ((c.myPrice - c.traderPrice) / c.traderPrice) * 100 : null;
              const now = priced.prices[c.token];
              const since = c.side === "buy" && c.myPrice && now ? ((now - c.myPrice) / c.myPrice) * 100 : null;
              return (
                <li key={c.signature} className="flex items-start gap-2 border-b border-line py-2 text-sm last:border-b-0">
                  <WalletAvatar address={c.from} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className={`font-semibold ${c.side === "buy" ? "text-up" : "text-down"}`}>{c.side === "buy" ? "Bought" : "Sold"}</span>{" "}
                    <Link href={`/t/${c.token}`} className="font-semibold">{c.symbol}</Link> after <span className="font-mono">{shortAddress(c.from)}</span>
                    {gap != null && (
                      <span className="block text-[13px] text-muted">
                        They {c.side === "buy" ? "paid" : "got"} {usd(c.traderPrice)}, you {c.side === "buy" ? "paid" : "got"} {usd(c.myPrice)}: {Math.abs(gap) < 0.05 ? "the same" : `${Math.abs(gap).toFixed(1)}% ${gap > 0 ? "higher" : "lower"}`}
                      </span>
                    )}
                    {since != null && <span className={`block text-[13px] ${since > 0 ? "text-up" : since < 0 ? "text-down" : "text-muted"}`}>{percent(since)} since your entry</span>}
                    <a href={`https://solscan.io/tx/${c.signature}`} target="_blank" rel="noopener" className="block text-[13px] text-brand-text underline underline-offset-2">
                      {c.at.slice(0, 16).replace("T", " ")} UTC on Solscan
                    </a>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </StickySide>
      <div className="flex min-w-0 flex-col gap-4">
        {ready ? <InCommon follows={follows} trades={feed.status === "ok" ? feed.trades : null} /> : <div className="skeleton h-28 w-full rounded-[14px]" aria-label="Loading what they have in common" />}
        {feedSection}
      </div>
    </div>
  );
}
