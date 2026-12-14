"use client";

import { Check, SlidersHorizontal, Timer, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { isAddress, SOL_MINT } from "@/lib/address";
import { shortAddress, usd, usdCompact } from "@/lib/format";
import { useSettings } from "@/lib/settings";
import { useCopyLog } from "./copy";
import { TxReceipt, type ReceiptRow } from "./tx-receipt";
import { WalletAvatar } from "./wallet-avatar";
import { useWallet, type Entry } from "./wallet-provider";

type Token = { address: string; symbol: string; decimals: number };
type Side = "buy" | "sell";
/** What an amount is typed in. SOL unless the reader picks US dollars. */
type Unit = "SOL" | "USD";
type CopyOf = { from: string; side: Side; usd: number | null; then: number | null };
type Priority = "normal" | "fast" | "turbo";
type Quote = { inAmount: string; outAmount: string; otherAmountThreshold: string; priceImpactPct: string };
type Result = { status: "waiting" | "working" | "confirming" | "confirmed" | "failed" | "error"; signature?: string; message?: string; note?: string };
/** What /api/tx says about a sent transaction. */
type TxState = { state: string; reason?: string; fee?: number | null; deposit?: number; time?: number | null; changes?: { mint: string; raw: string; decimals: number | null }[] };
type Step = { name: "idle" } | { name: "quoting" } | { name: "quoted"; quote: Quote } | { name: "running" } | { name: "finished" } | { name: "error"; message: string };

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
/** What a buy is paid with and a sale is paid out in. */
const MONEY = { SOL: { mint: SOL_MINT, decimals: 9 }, USDC: { mint: USDC_MINT, decimals: 6 } } as const;
type Money = keyof typeof MONEY;
const SELL_PRESETS = [25, 50, 75, 100];
const SOL_PRESETS = [0.1, 0.25, 0.5, 1];
/** The smallest trade offered: about a tenth of a cent of fees on 0.001 SOL still leaves a real trade. */
const MIN_SOL = 0.001;
const DEFAULT_SOL = 0.1;
/** A number for the amount box: SOL to 4 places, dollars to 2. */
const typed = (v: number, unit: Unit) => (Number.isFinite(v) && v > 0 ? String(Math.floor(v * (unit === "SOL" ? 1e4 : 100)) / (unit === "SOL" ? 1e4 : 100)) : "");
const shown = (v: number, unit: Unit) => (unit === "SOL" ? `${v.toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL` : v.toLocaleString("en-US", { style: "currency", currency: "USD" }));
const ZERO = BigInt(0);
const SLIPPAGES = [50, 100, 200, 500];
const PRIORITIES: { id: Priority; label: string; note: string }[] = [
  { id: "normal", label: "Normal", note: "The usual network fee." },
  { id: "fast", label: "Fast", note: "Pays up to 0.001 SOL more to land sooner." },
  { id: "turbo", label: "Turbo", note: "Pays up to 0.004 SOL more. For very busy moments." },
];

function units(raw: string | bigint, decimals: number): string {
  return (Number(raw) / 10 ** decimals).toLocaleString("en-US", { maximumSignificantDigits: 6 });
}

function short(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : "";
  return message.length > 0 && message.length < 160 ? message : fallback;
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? "The request did not go through. Try again.");
  return json;
}

/** Buy or sell a token through Jupiter, with one wallet or several at once. */
export function SwapPanel({ token, solPrice, price = null }: { token: Token; solPrice: number | null; price?: number | null }) {
  const query = useSearchParams();
  const { ready } = useWallet();
  const settings = useSettings();
  const from = query.get("from");
  const copied = Number(query.get("usd"));
  const then = Number(query.get("then"));
  const copy: CopyOf | null = isAddress(from)
    ? { from, side: query.get("copy") === "sell" ? "sell" : "buy", usd: Number.isFinite(copied) && copied > 0 ? copied : null, then: Number.isFinite(then) && then > 0 ? then : null }
    : null;

  if (token.address === SOL_MINT) {
    return (
      <section id="swap" className="rounded-card bg-card p-5">
        <h2 className="font-semibold">Swap</h2>
        <p className="mt-1 text-muted">SOL is what you pay with here. Open any other token to buy it with SOL or sell it back.</p>
      </section>
    );
  }
  if (!ready) return <div id="swap" className="skeleton h-72 w-full rounded-[14px]" aria-label="Loading swap" />;
  // A link can carry the trade to start with: Ask Zolvy's Buy button, or the browser extension's Trade tab.
  // ?side=buy|sell, then ?sol= or ?usd= for an amount, or ?pct= for a share of a holding to sell.
  const asked = !copy && Number.isFinite(copied) && copied > 0 && copied <= 100_000 ? copied : null;
  const askedSol = Number(query.get("sol"));
  const solAmount = !copy && Number.isFinite(askedSol) && askedSol > 0 && askedSol <= 10_000 ? askedSol : null;
  const askedPct = Number(query.get("pct"));
  const pct = Number.isInteger(askedPct) && askedPct >= 1 && askedPct <= 100 ? askedPct : null;
  const side: Side = copy?.side ?? (query.get("side") === "sell" ? "sell" : "buy");
  const unit: Unit = asked != null ? "USD" : "SOL";
  const amount = asked ?? solAmount ?? (side === "buy" ? DEFAULT_SOL : null);
  return (
    <SwapForm
      key={`${copy?.from ?? ""}:${side}:${unit}:${amount ?? ""}:${pct ?? ""}`}
      token={token}
      solPrice={solPrice}
      price={price}
      copy={copy}
      startSide={side}
      startUnit={unit}
      startAmount={amount}
      startPct={pct}
      usdPresets={settings.buyPresets}
      defaultSlippage={settings.slippageBps}
    />
  );
}

type FormProps = {
  token: Token;
  solPrice: number | null;
  price: number | null;
  copy: CopyOf | null;
  startSide: Side;
  startUnit: Unit;
  startAmount: number | null;
  startPct: number | null;
  usdPresets: number[];
  defaultSlippage: number;
};

function SwapForm({ token, solPrice, price, copy, startSide, startUnit, startAmount, startPct, usdPresets, defaultSlippage }: FormProps) {
  const { entries, active, vault, signAndSend } = useWallet();
  const { add: logCopy } = useCopyLog();
  const [side, setSide] = useState<Side>(startSide);
  const [unit, setUnit] = useState<Unit>(startUnit);
  /** The buy amount, in the chosen unit */
  const [amount, setAmount] = useState(startSide === "buy" && startAmount ? String(startAmount) : String(startUnit === "USD" ? usdPresets[0] ?? 10 : DEFAULT_SOL));
  const [percent, setPercent] = useState(startPct ?? 50);
  /** A sale sized by its value in the chosen unit. Empty means the share above is used. */
  const [sellValue, setSellValue] = useState(startSide === "sell" && startAmount && !startPct ? String(startAmount) : "");
  /** Wallet ids ticked by the user. Null means "just the active wallet". */
  const [picked, setPicked] = useState<string[] | null>(null);
  const [held, setHeld] = useState<Record<string, string>>({});
  /** SOL balance per wallet address, in SOL */
  const [sol, setSol] = useState<Record<string, number>>({});
  /** USDC balance per wallet address, in dollars. Read only when the reader pays with USDC. */
  const [usdc, setUsdc] = useState<Record<string, number>>({});
  const [money, setMoney] = useState<Money>("SOL");
  const [step, setStep] = useState<Step>({ name: "idle" });
  const [results, setResults] = useState<Record<string, Result>>({});
  /** The receipt of the last swap: kept after it is closed, so it can be opened again. */
  const [receipt, setReceipt] = useState<{ side: Side; symbol: string; rows: ReceiptRow[] } | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [slippage, setSlippage] = useState(defaultSlippage);
  const [priority, setPriority] = useState<Priority>("normal");
  const [showOptions, setShowOptions] = useState(false);
  /** Per wallet dollar amounts, used only when "different amount per wallet" is on */
  const [uneven, setUneven] = useState(false);
  const [custom, setCustom] = useState<Record<string, string>>({});
  /** How far the price has moved since the copied trade, in percent */
  const lag = copy?.then && price ? ((price - copy.then) / copy.then) * 100 : null;
  /** What the copied trader's wallet is worth, to work out what share of it the trade was */
  const [traderValue, setTraderValue] = useState<number | null>(null);
  const copyFrom = copy?.from ?? null;

  useEffect(() => {
    if (!copyFrom) return;
    let cancelled = false;
    getJson<{ report: { valueUsd: number | null } }>(`/api/wallet-report?address=${copyFrom}`)
      .then((json) => {
        if (!cancelled) setTraderValue(json.report.valueUsd);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [copyFrom]);

  const chosen = useMemo(() => {
    const ids = picked ?? (active ? [active.id] : []);
    return entries.filter((e) => ids.includes(e.id));
  }, [picked, active, entries]);
  const addresses = chosen.map((e) => e.address).join(",");
  const round = step.name === "finished" ? 1 : 0;

  useEffect(() => {
    if (!addresses) return;
    let cancelled = false;
    for (const address of addresses.split(",")) {
      getJson<{ raw: string }>(`/api/balance?address=${address}&mint=${token.address}`)
        .then((json) => {
          if (!cancelled) setHeld((prev) => ({ ...prev, [address]: json.raw }));
        })
        .catch(() => undefined);
      getJson<{ lamports: number }>(`/api/balance?address=${address}`)
        .then((json) => {
          if (!cancelled) setSol((prev) => ({ ...prev, [address]: json.lamports / 1e9 }));
        })
        .catch(() => undefined);
      if (money === "USDC") {
        getJson<{ raw: string }>(`/api/balance?address=${address}&mint=${USDC_MINT}`)
          .then((json) => {
            if (!cancelled) setUsdc((prev) => ({ ...prev, [address]: Number(json.raw) / 1e6 }));
          })
          .catch(() => undefined);
      }
    }
    return () => {
      cancelled = true;
    };
  }, [addresses, token.address, round, money]);

  const solP = solPrice && solPrice > 0 ? solPrice : null;
  /** Dollars for a number typed in the chosen unit. */
  const asUsd = (v: number) => (unit === "USD" ? v : solP ? v * solP : NaN);
  const typedFor = (id: string) => Number(uneven ? (custom[id] ?? amount) : amount);
  const usdEach = asUsd(Number(amount));
  const usdFor = (id: string) => asUsd(typedFor(id));
  /** Dollars per one unit of what is paid with: the SOL price, or 1 for USDC. */
  const moneyPrice = money === "USDC" ? 1 : solPrice;
  /** An amount of the paying money (SOL or USDC) in the chosen unit, for Max and the share buttons. */
  const moneyToUnit = (m: number) => (money === "SOL" ? (unit === "SOL" ? m : solP ? m * solP : NaN) : unit === "USD" ? m : solP ? m / solP : NaN);
  const lamportsFor = (id: string) => {
    const v = typedFor(id);
    if (!(v > 0)) return ZERO;
    // SOL typed and SOL paid: the exact amount, with no price in between.
    if (unit === "SOL" && money === "SOL") return BigInt(Math.floor(v * 1e9));
    const usd = asUsd(v);
    return moneyPrice && usd > 0 ? BigInt(Math.floor((usd / moneyPrice) * 10 ** MONEY[money].decimals)) : ZERO;
  };
  const tokenUsd = price && price > 0 ? price : null;
  /** The token amount a value-sized sale stands for, before it is checked against the holding. */
  const valueRaw = () => {
    const usd = asUsd(Number(sellValue));
    return sellValue && usd > 0 && tokenUsd ? BigInt(Math.floor((usd / tokenUsd) * 10 ** token.decimals)) : ZERO;
  };
  const sellAmount = (address: string) => (sellValue ? valueRaw() : (BigInt(held[address] ?? "0") * BigInt(percent)) / BigInt(100));
  /** What a holding is worth in the chosen unit. */
  const holdingWorth = (raw: string | undefined) => {
    if (raw === undefined || !tokenUsd) return null;
    const usd = (Number(raw) / 10 ** token.decimals) * tokenUsd;
    return unit === "USD" ? usd : solP ? usd / solP : null;
  };
  /** The smallest trade in the chosen unit. */
  const minTyped = unit === "SOL" ? MIN_SOL : solP ? Math.ceil(MIN_SOL * solP * 100) / 100 : 0.2;
  function switchUnit(next: Unit) {
    if (next === unit) return;
    const convert = (text: string) => {
      const v = Number(text);
      if (!text || !(v > 0) || !solP) return text;
      // Rounded, not cut, so a minimum stays a minimum in the other unit.
      const f = next === "SOL" ? 1e4 : 100;
      return String(Math.round((next === "USD" ? v * solP : v / solP) * f) / f);
    };
    setAmount(convert(amount));
    setSellValue(convert(sellValue));
    setCustom(Object.fromEntries(Object.entries(custom).map(([k, v]) => [k, convert(v)])));
    setUnit(next);
    reset();
  }
  const first = chosen[0];
  /** With several wallets ticked, sizing follows the one holding the least SOL so none of them falls short. */
  const known = chosen.map((e) => (money === "USDC" ? usdc[e.address] : sol[e.address])).filter((v): v is number => v !== undefined);
  const available = known.length === chosen.length && known.length > 0 ? Math.min(...known) : null;
  // SOL also pays the network fee, so a little is kept back. USDC is spent whole: its fee comes out of the wallet's SOL.
  const spendable = available != null ? (money === "USDC" ? available : Math.max(0, available - 0.01)) : null;
  const previewAmount = !first ? ZERO : side === "buy" ? lamportsFor(first.id) : sellAmount(first.address);
  const totalUsd = chosen.reduce((sum, e) => sum + (usdFor(e.id) > 0 ? usdFor(e.id) : 0), 0);
  /** The copied trade as a share of what the trader's wallet holds, applied to this user's spendable SOL. */
  const traderShare = copy?.usd && traderValue && traderValue > 0 ? Math.min(1, copy.usd / traderValue) : null;
  const mints = side === "buy" ? [MONEY[money].mint, token.address] : [token.address, MONEY[money].mint];
  const busy = step.name === "quoting" || step.name === "running";
  const locked = vault !== "open" && chosen.some((e) => e.kind === "local");
  /** A buy bigger than what a picked wallet can spend would only fail in the dry run, so it is caught here, in plain words. */
  const tooMuch = side === "buy" && spendable != null && chosen.some((e) => Number(lamportsFor(e.id)) / 10 ** MONEY[money].decimals > spendable + 1e-9);
  /** Below the smallest trade offered. */
  const tooLittle = side === "buy" ? Number(amount) > 0 && Number(amount) < minTyped - 1e-9 : Boolean(sellValue) && Number(sellValue) > 0 && Number(sellValue) < minTyped - 1e-9;
  /** A value-sized sale bigger than what the wallet holds. */
  const sellTooMuch = side === "sell" && Boolean(sellValue) && chosen.some((e) => held[e.address] !== undefined && valueRaw() > BigInt(held[e.address]));
  const reset = () => setStep({ name: "idle" });

  function toggle(id: string) {
    const current = picked ?? (active ? [active.id] : []);
    setPicked(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
    reset();
  }

  async function preview() {
    setStep({ name: "quoting" });
    try {
      const json = await getJson<{ quote: Quote }>(`/api/quote?inputMint=${mints[0]}&outputMint=${mints[1]}&amount=${previewAmount}&slippageBps=${slippage}`);
      setStep({ name: "quoted", quote: json.quote });
    } catch (e) {
      setStep({ name: "error", message: short(e, "No quote came back. Try again.") });
    }
  }

  async function swapWith(entry: Entry): Promise<string> {
    let amount = lamportsFor(entry.id);
    if (side === "buy" && amount <= ZERO) throw new Error("No amount was set for this wallet.");
    if (side === "sell") {
      const balance = await getJson<{ raw: string }>(`/api/balance?address=${entry.address}&mint=${token.address}`);
      const holding = BigInt(balance.raw);
      const wanted = valueRaw();
      amount = sellValue ? (wanted > holding ? holding : wanted) : (holding * BigInt(percent)) / BigInt(100);
      if (amount <= ZERO) throw new Error(`This wallet holds no ${token.symbol}.`);
    }
    const { quote } = await getJson<{ quote: Quote }>(`/api/quote?inputMint=${mints[0]}&outputMint=${mints[1]}&amount=${amount}&slippageBps=${slippage}`);
    const built = await getJson<{ transaction: string }>("/api/swap", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ quote, userPublicKey: entry.address, priority }),
    });
    // A dry run on the network first. A swap that would fail stops here, before the wallet is asked and before any fee.
    const dry = await getJson<{ ok: boolean | null; reason?: string }>("/api/simulate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ transaction: built.transaction }),
    }).catch(() => ({ ok: null as boolean | null, reason: undefined }));
    if (dry.ok === false) throw new Error(`${dry.reason ?? "The network rejected this swap in a dry run."} Nothing was sent.`);
    setResults((prev) => ({ ...prev, [entry.id]: { status: "working", note: dry.ok ? "Dry run passed. Sign in your wallet." : "Sign in your wallet." } }));
    return signAndSend(Uint8Array.from(atob(built.transaction), (c) => c.charCodeAt(0)), entry.id);
  }

  /**
   * Asks Solana about a sent swap until it is confirmed or failed, then fills in that wallet's row of the receipt with
   * what really moved. Gives up quietly after four minutes; by then the row already says it is slow and links to Solscan.
   */
  async function settle(entry: Entry, signature: string, update: (patch: Partial<ReceiptRow>) => void): Promise<"confirmed" | "failed" | "slow"> {
    const started = Date.now();
    let slow = false;
    const pay = MONEY[money];
    for (;;) {
      const r = await getJson<TxState>(`/api/tx?signature=${signature}&owner=${entry.address}&mints=${mints.join(",")}`, { signal: AbortSignal.timeout(12_000) }).catch(() => null);
      const waited = Date.now() - started;
      if (r?.state === "failed") {
        update({ state: "failed", reason: r.reason, fee: r.fee != null ? r.fee / 1e9 : null });
        return "failed";
      }
      if ((r?.state === "confirmed" || r?.state === "finalized") && (r.changes || waited > 30_000)) {
        const moved = (mint: string, decimals: number, symbol: string) => {
          const c = r.changes?.find((x) => x.mint === mint);
          if (!c) return undefined;
          const v = BigInt(c.raw);
          return `${units(v < ZERO ? -v : v, c.decimals ?? decimals)} ${symbol}`;
        };
        const paid = moved(pay.mint, pay.decimals, money);
        const tokens = moved(token.address, token.decimals, token.symbol);
        update({
          state: "confirmed",
          out: side === "buy" ? paid : tokens,
          in: side === "buy" ? tokens : paid,
          fee: r.fee != null ? r.fee / 1e9 : null,
          deposit: r.deposit ? r.deposit / 1e9 : null,
          time: r.time ?? null,
        });
        return "confirmed";
      }
      if (waited > 90_000 && !slow) {
        slow = true;
        update({ state: "slow" });
      }
      if (waited > 240_000) return "slow";
      await new Promise((done) => setTimeout(done, waited > 90_000 ? 4000 : 1500));
    }
  }

  async function confirm() {
    setStep({ name: "running" });
    setResults(Object.fromEntries(chosen.map((e) => [e.id, { status: "waiting" } satisfies Result])));
    // The receipt opens with the first signature and follows every wallet until Solana has answered for each.
    const rows: ReceiptRow[] = chosen.map((e) => ({ id: e.id, wallet: e.name, state: "signing" }));
    const show = () => setReceipt({ side, symbol: token.symbol, rows: rows.map((r) => ({ ...r })) });
    const patch = (id: string) => (p: Partial<ReceiptRow>) => {
      const row = rows.find((r) => r.id === id);
      if (row) Object.assign(row, p);
      show();
    };
    let opened = false;
    const settling: Promise<void>[] = [];
    for (const entry of chosen) {
      setResults((prev) => ({ ...prev, [entry.id]: { status: "working" } }));
      try {
        const signature = await swapWith(entry);
        setResults((prev) => ({ ...prev, [entry.id]: { status: "confirming", signature } }));
        patch(entry.id)({ state: "confirming", signature });
        if (!opened) {
          opened = true;
          setReceiptOpen(true);
        }
        settling.push(
          settle(entry, signature, patch(entry.id)).then((outcome) => {
            setResults((prev) => ({ ...prev, [entry.id]: { ...prev[entry.id], status: outcome === "slow" ? "confirming" : outcome } }));
            if (outcome === "confirmed" && copy) logCopy({ at: new Date().toISOString(), token: token.address, symbol: token.symbol, side, from: copy.from, signature, traderPrice: copy.then ?? undefined, myPrice: price ?? undefined });
          }),
        );
      } catch (e) {
        const message = short(e, "The wallet did not sign. Nothing was sent from it.");
        setResults((prev) => ({ ...prev, [entry.id]: { status: "error", message } }));
        patch(entry.id)({ state: "failed", reason: message });
      }
    }
    await Promise.all(settling);
    setStep({ name: "finished" });
  }

  const unitToggle = (
    <div role="group" aria-label="Amount in" className="grid shrink-0 grid-cols-2 gap-0.5 rounded-full bg-raised p-0.5 text-[13px]">
      {(["SOL", "USD"] as const).map((u) => (
        <button key={u} type="button" aria-pressed={unit === u} disabled={busy || (!solP && u !== unit)} onClick={() => switchUnit(u)} className={`press min-h-8 rounded-full px-3 font-semibold ${unit === u ? "bg-card" : "text-muted"}`}>
          {u}
        </button>
      ))}
    </div>
  );
  const [payDecimals, getDecimals] = side === "buy" ? [MONEY[money].decimals, token.decimals] : [token.decimals, MONEY[money].decimals];
  const [paySymbol, getSymbol] = side === "buy" ? [money, token.symbol] : [token.symbol, money];
  const many = chosen.length > 1;

  return (
    <section id="swap" aria-labelledby="swap-title" className="rounded-card bg-card p-5">
      <h2 id="swap-title" className="font-semibold">
        Swap
      </h2>

      {copy && (
        <div className="mt-3 rounded-xl bg-raised p-3 text-sm">
          <p className="flex items-center gap-2">
            <WalletAvatar address={copy.from} size={28} />
            <span>
              Copying a {copy.side} by trader <span className="font-mono">{shortAddress(copy.from)}</span>. Read the check result first. You choose the amount and you sign.
            </span>
          </p>
          {lag != null && copy.then != null && price != null && (
            <p className="mt-2 flex items-center gap-2 border-t border-line pt-2">
              <Timer aria-hidden="true" className={`size-4 shrink-0 ${Math.abs(lag) < 3 ? "text-muted" : lag > 0 ? "text-caution" : "text-up"}`} />
              <span>
                The trader {copy.side === "buy" ? "paid" : "sold at"} {usd(copy.then)}. It is {usd(price)} now,{" "}
                <span className="font-semibold">
                  {Math.abs(lag) < 0.05 ? "the same price" : `${Math.abs(lag).toFixed(1)}% ${lag > 0 ? "higher" : "lower"}`}
                </span>
                {copy.side === "buy" && lag >= 3 ? ". You would be buying above their entry." : "."}
              </span>
            </p>
          )}
        </div>
      )}

      <div role="group" aria-label="Buy or sell" className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-raised p-1">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            type="button"
            data-key={s}
            aria-pressed={side === s}
            disabled={busy}
            onClick={() => {
              setSide(s);
              reset();
            }}
            className={`press min-h-11 rounded-full font-semibold ${side === s ? "bg-card" : "text-muted"}`}
          >
            {s === "buy" ? `Buy ${token.symbol}` : `Sell ${token.symbol}`}
          </button>
        ))}
      </div>

      {entries.length > 0 && (
        <fieldset className="mt-4" disabled={busy}>
          <legend className="flex w-full items-center justify-between text-sm text-muted">
            <span>{entries.length > 1 ? "Wallets to use (tick one or more)" : "Wallet"}</span>
            {entries.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setPicked(chosen.length === entries.length ? [] : entries.map((e) => e.id));
                  reset();
                }}
                className="min-h-9 font-semibold text-brand-text"
              >
                {chosen.length === entries.length ? "Clear" : "Use all"}
              </button>
            )}
          </legend>
          {entries.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setSide("sell");
                setPercent(100);
                setPicked(entries.map((e) => e.id));
                reset();
              }}
              className="press mt-1 min-h-10 w-full rounded-full bg-raised text-sm font-semibold text-down"
            >
              Sell all {token.symbol} from every wallet
            </button>
          )}
          <ul className="mt-1 flex flex-col gap-1.5">
            {entries.map((entry) => {
              const on = chosen.some((c) => c.id === entry.id);
              const raw = held[entry.address];
              return (
                <li key={entry.id}>
                  <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 ${on ? "bg-raised" : ""}`}>
                    <input type="checkbox" checked={on} onChange={() => toggle(entry.id)} className="size-5 shrink-0" />
                    <WalletAvatar address={entry.address} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{entry.name}</span>
                      <span className="block truncate text-[12px] text-muted">
                        <span className="font-mono">{shortAddress(entry.address)}</span>
                        {on && raw !== undefined && ` · holds ${units(raw, token.decimals)} ${token.symbol}`}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}

      {side === "buy" ? (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="swap-amount" className="text-sm text-muted">
              {many ? `Amount from each wallet, paid in ${money}` : `Amount, paid in ${money}`}
            </label>
            {unitToggle}
          </div>
          <div className="mt-1 flex items-center gap-2 rounded-[14px] bg-raised px-4">
            {unit === "USD" && <span aria-hidden="true" className="font-display text-xl font-bold">$</span>}
            <input
              id="swap-amount"
              inputMode="decimal"
              value={amount}
              disabled={busy}
              aria-label={`Amount in ${unit === "SOL" ? "SOL" : "US dollars"}`}
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^0-9.]/g, "").slice(0, 12));
                reset();
              }}
              className="min-h-14 w-full bg-transparent font-display text-xl font-bold outline-none"
            />
            {unit === "SOL" && <span aria-hidden="true" className="font-semibold text-muted">SOL</span>}
          </div>
          {unit === "SOL" && usdEach > 0 && <p className="mt-1 text-[13px] text-muted">About {usd(usdEach)}</p>}
          {unit === "USD" && solP && Number(amount) > 0 && <p className="mt-1 text-[13px] text-muted">About {(Number(amount) / solP).toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL</p>}
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(unit === "SOL" ? SOL_PRESETS : usdPresets).map((v) => (
              <button key={v} type="button" aria-pressed={Number(amount) === v} disabled={busy} onClick={() => { setAmount(String(v)); reset(); }} className={`press min-h-11 rounded-full font-semibold ${Number(amount) === v ? "bg-text text-canvas" : "bg-raised"}`}>
                {unit === "SOL" ? v : `$${v}`}
              </button>
            ))}
          </div>
          {/* A balance and its shortcuts only mean something once a wallet is picked. */}
          {chosen.length > 0 && (
            <>
              <div className="mt-3 flex items-center justify-between gap-2 text-sm">
                <span className="text-muted">
                  {many ? "Smallest balance" : "Available"}:{" "}
                  <span className="font-semibold text-text">
                    {available == null ? "…" : `${available.toLocaleString("en-US", { maximumFractionDigits: 4 })} ${money}`}
                  </span>
                  {available != null && moneyPrice && money === "SOL" ? ` (${(available * moneyPrice).toLocaleString("en-US", { style: "currency", currency: "USD" })})` : ""}
                </span>
              </div>
              <div role="group" aria-label={`Use a share of the available ${money}`} className="mt-2 grid grid-cols-5 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setAmount(String(minTyped));
                    reset();
                  }}
                  className="press min-h-10 rounded-full bg-raised text-sm font-semibold disabled:opacity-50"
                >
                  Min
                </button>
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    disabled={busy || !spendable || !Number.isFinite(moneyToUnit(1))}
                    onClick={() => {
                      if (!spendable) return;
                      setAmount(typed(moneyToUnit(spendable * (pct / 100)), unit));
                      reset();
                    }}
                    className="press min-h-10 rounded-full bg-raised text-sm font-semibold disabled:opacity-50"
                  >
                    {pct === 100 ? "Max" : `${pct}%`}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[12px] text-muted">
                Min is {shown(minTyped, unit)}. {money === "SOL" ? "Max keeps 0.01 SOL back for network fees." : "Network fees are still paid in SOL, so the wallet needs a little SOL too."}
              </p>
            </>
          )}
          {traderShare != null && spendable != null && moneyPrice && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setAmount(typed(moneyToUnit(spendable * traderShare), unit));
                reset();
              }}
              className="press mt-2 min-h-11 w-full rounded-full bg-raised px-3 text-sm font-semibold"
            >
              Match the trader&apos;s share: {(traderShare * 100).toFixed(1)}% of your {money} ({usdCompact(spendable * traderShare * moneyPrice)})
            </button>
          )}
          {many && (
            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={uneven} onChange={(e) => { setUneven(e.target.checked); reset(); }} className="size-5" />
              Different amount per wallet
            </label>
          )}
          {many && uneven && (
            <ul className="flex flex-col gap-1.5">
              {chosen.map((entry) => (
                <li key={entry.id}>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{entry.name}</span>
                    <span aria-hidden="true" className="font-semibold">{unit === "USD" ? "$" : "SOL"}</span>
                    <input
                      inputMode="decimal"
                      aria-label={`Amount from ${entry.name}`}
                      value={custom[entry.id] ?? amount}
                      disabled={busy}
                      onChange={(e) => {
                        setCustom({ ...custom, [entry.id]: e.target.value.replace(/[^0-9.]/g, "").slice(0, 12) });
                        reset();
                      }}
                      className="min-h-11 w-28 rounded-[14px] bg-raised px-3 text-base font-semibold outline-none"
                    />
                  </label>
                </li>
              ))}
            </ul>
          )}
          {many && totalUsd > 0 && (
            <p className="mt-2 text-sm">
              {uneven ? `${chosen.length} wallets` : `${shown(Number(amount), unit)} from each of ${chosen.length} wallets`}, {usd(totalUsd)} in total.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted">{many ? `Share of each wallet's ${token.symbol} to sell` : `Share of your ${token.symbol} to sell`}</p>
            {unitToggle}
          </div>
          <div className="mt-1 grid grid-cols-4 gap-2">
            {SELL_PRESETS.map((v) => {
              const on = !sellValue && percent === v;
              return (
                <button key={v} type="button" aria-pressed={on} disabled={busy} onClick={() => { setPercent(v); setSellValue(""); reset(); }} className={`press min-h-11 rounded-full font-semibold ${on ? "bg-text text-canvas" : "bg-raised"}`}>
                  {v === 100 ? "All" : `${v}%`}
                </button>
              );
            })}
          </div>
          <label htmlFor="swap-sell" className="mt-3 block text-sm text-muted">
            Or sell an amount worth, in {unit === "SOL" ? "SOL" : "US dollars"}
          </label>
          <div className="mt-1 flex items-center gap-2 rounded-[14px] bg-raised px-4">
            {unit === "USD" && <span aria-hidden="true" className="font-display text-xl font-bold">$</span>}
            <input
              id="swap-sell"
              inputMode="decimal"
              value={sellValue}
              disabled={busy || !tokenUsd}
              placeholder={first && holdingWorth(held[first.address]) ? typed((holdingWorth(held[first.address]) ?? 0) * (percent / 100), unit) : "0"}
              onChange={(e) => {
                setSellValue(e.target.value.replace(/[^0-9.]/g, "").slice(0, 12));
                reset();
              }}
              className="min-h-12 w-full bg-transparent font-display text-lg font-bold outline-none placeholder:text-muted"
            />
            {unit === "SOL" && <span aria-hidden="true" className="font-semibold text-muted">SOL</span>}
          </div>
          {first && held[first.address] !== undefined && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-muted">
                {many ? `${first.name} holds` : "Available"}:{" "}
                <span className="font-semibold text-text">
                  {units(held[first.address], token.decimals)} {token.symbol}
                </span>
                {holdingWorth(held[first.address]) != null ? ` (${shown(holdingWorth(held[first.address]) ?? 0, unit)})` : ""}
              </span>
              <span className="flex gap-2">
                <button type="button" disabled={busy || !tokenUsd} onClick={() => { setSellValue(String(minTyped)); reset(); }} className="press min-h-9 rounded-full bg-raised px-3 font-semibold disabled:opacity-50">
                  Min
                </button>
                <button type="button" disabled={busy} onClick={() => { setPercent(100); setSellValue(""); reset(); }} className="press min-h-9 rounded-full bg-raised px-3 font-semibold">
                  Max
                </button>
              </span>
            </div>
          )}
        </div>
      )}

      <button type="button" aria-expanded={showOptions} aria-controls="swap-options" onClick={() => setShowOptions((v) => !v)} className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold text-muted">
        <SlidersHorizontal aria-hidden="true" className="size-4" />
        {side === "buy" ? "Pay with" : "Paid in"} {money} · slippage {slippage / 100}% · {PRIORITIES.find((p) => p.id === priority)?.label?.toLowerCase()} speed
      </button>
      {showOptions && (
        <div id="swap-options" className="pop-in rounded-2xl bg-raised p-3 text-sm">
          <p className="font-medium">Slippage: cancel the swap if the price moves against you by more than</p>
          <div role="group" aria-label="Slippage" className="mt-1 grid grid-cols-4 gap-1.5">
            {SLIPPAGES.map((bps) => (
              <button key={bps} type="button" aria-pressed={slippage === bps} disabled={busy} onClick={() => { setSlippage(bps); reset(); }} className={`press min-h-10 rounded-full font-semibold ${slippage === bps ? "bg-text text-canvas" : "bg-card"}`}>
                {bps / 100}%
              </button>
            ))}
          </div>
          <p className="mt-3 font-medium">{side === "buy" ? "Pay with" : "Get paid in"}</p>
          <div role="group" aria-label={side === "buy" ? "Pay with" : "Get paid in"} className="mt-1 grid grid-cols-2 gap-1.5">
            {(Object.keys(MONEY) as Money[]).map((m) => (
              <button key={m} type="button" aria-pressed={money === m} disabled={busy} onClick={() => { setMoney(m); reset(); }} className={`press min-h-10 rounded-full font-semibold ${money === m ? "bg-text text-canvas" : "bg-card"}`}>
                {m}
              </button>
            ))}
          </div>
          <p className="mt-3 font-medium">Speed</p>
          <div role="group" aria-label="Speed" className="mt-1 grid grid-cols-3 gap-1.5">
            {PRIORITIES.map((p) => (
              <button key={p.id} type="button" aria-pressed={priority === p.id} disabled={busy} onClick={() => setPriority(p.id)} className={`press min-h-10 rounded-full font-semibold ${priority === p.id ? "bg-text text-canvas" : "bg-card"}`}>
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[13px] text-muted">{PRIORITIES.find((p) => p.id === priority)?.note} New tokens often need 2% or more slippage to go through.</p>
        </div>
      )}

      {step.name === "quoted" && (
        <dl className="mt-4 space-y-2 rounded-2xl bg-raised p-4 text-[15px]">
          <Line label="You pay" value={`${units(step.quote.inAmount, payDecimals)} ${paySymbol}`} />
          <Line label="You get about" value={`${units(step.quote.outAmount, getDecimals)} ${getSymbol}`} />
          <Line label="At worst" value={`${units(step.quote.otherAmountThreshold, getDecimals)} ${getSymbol}`} />
          <Line label="Your trade moves the price by" value={`${(Number(step.quote.priceImpactPct) * 100).toFixed(2)}%`} />
          <p className="pt-1 text-[13px] text-muted">
            {many ? `Shown for ${first?.name}. Each wallet gets its own fresh quote the moment it signs. ` : ""}Prices come from Jupiter. A small Solana network fee is added.
          </p>
        </dl>
      )}

      {step.name === "error" && (
        <p role="alert" className="mt-4 text-down">
          {step.message}
        </p>
      )}

      {(step.name === "running" || step.name === "finished") && (
        <ul className="mt-4 flex flex-col gap-2" aria-live="polite">
          {chosen.map((entry) => {
            const r = results[entry.id];
            return (
              <li key={entry.id} className="rounded-xl bg-raised p-3 text-sm">
                <p className="flex items-center justify-between gap-2 font-semibold">
                  <span className="truncate">{entry.name}</span>
                  {r?.status === "working" && <span className="font-normal text-muted">{r.note ?? "Checking with a dry run"}</span>}
                  {r?.status === "waiting" && <span className="font-normal text-muted">Waiting its turn</span>}
                  {r?.status === "confirming" && (
                    <span className="flex items-center gap-1.5 font-normal text-muted">
                      <span aria-hidden="true" className="spinner" />
                      Confirming on Solana
                    </span>
                  )}
                  {r?.status === "confirmed" && (
                    <span className="flex items-center gap-1 text-up">
                      <Check aria-hidden="true" className="size-4" strokeWidth={2.6} />
                      Confirmed
                    </span>
                  )}
                  {r?.status === "failed" && (
                    <span className="flex items-center gap-1 text-down">
                      <X aria-hidden="true" className="size-4" strokeWidth={2.6} />
                      Failed on Solana
                    </span>
                  )}
                  {r?.status === "error" && (
                    <span className="flex items-center gap-1 text-down">
                      <X aria-hidden="true" className="size-4" strokeWidth={2.6} />
                      Not sent
                    </span>
                  )}
                </p>
                {r?.signature && (
                  <a className="text-brand-text underline underline-offset-2" href={`https://solscan.io/tx/${r.signature}`} target="_blank" rel="noopener">
                    View on Solscan
                  </a>
                )}
                {r?.message && <p className="text-down">{r.message}</p>}
              </li>
            );
          })}
          {receipt && !receiptOpen && (
            <li>
              <button type="button" onClick={() => setReceiptOpen(true)} className="press min-h-10 rounded-full bg-raised px-4 text-sm font-semibold">
                Open the receipt
              </button>
            </li>
          )}
        </ul>
      )}
      {receipt && receiptOpen && <TxReceipt side={receipt.side} symbol={receipt.symbol} rows={receipt.rows} onClose={() => setReceiptOpen(false)} />}

      {tooMuch && step.name !== "running" && step.name !== "finished" && (
        <p role="status" className="mt-4 rounded-xl bg-raised p-3 text-sm">
          {spendable === 0 ? (
            <>
              <span className="font-semibold text-caution">{many ? "A picked wallet has" : "This wallet has"} no {money} to pay with yet.</span> Add some from the{" "}
              <Link href="/profile" className="font-semibold text-brand-text underline underline-offset-2">Deposit tab of your wallet</Link>, then come back.
            </>
          ) : (
            <>
              <span className="font-semibold text-caution">That is more than {many ? "the smallest wallet" : "this wallet"} can spend</span> ({usd((spendable ?? 0) * (moneyPrice ?? 0))} of {money}). Pick a smaller amount or tap Max.
            </>
          )}
        </p>
      )}

      {(tooLittle || sellTooMuch) && step.name !== "running" && step.name !== "finished" && (
        <p role="status" className="mt-4 rounded-xl bg-raised p-3 text-sm">
          {tooLittle ? (
            <>
              <span className="font-semibold text-caution">That is below the smallest trade</span> of {shown(minTyped, unit)}. Tap Min or type more.
            </>
          ) : (
            <>
              <span className="font-semibold text-caution">That is more {token.symbol} than {many ? "a picked wallet" : "this wallet"} holds.</span> Tap Max to sell all of it.
            </>
          )}
        </p>
      )}

      {locked && (
        <p className="mt-4 rounded-xl bg-raised p-3 text-sm">
          A wallet saved on this device is locked.{" "}
          <Link href="/profile#wallets" className="font-semibold text-brand-text underline underline-offset-2">
            Unlock it in Profile
          </Link>
          , then come back.
        </p>
      )}

      {entries.length === 0 ? (
        <Link href="/profile" className="press mt-4 flex min-h-12 w-full items-center justify-center rounded-full bg-brand font-semibold text-white">
          Add a wallet to swap
        </Link>
      ) : step.name === "finished" ? (
        <button type="button" onClick={reset} className="press mt-4 min-h-12 w-full rounded-full bg-raised font-semibold">
          Make another swap
        </button>
      ) : step.name === "quoted" ? (
        <button type="button" disabled={locked || tooMuch || tooLittle || sellTooMuch} onClick={confirm} className="press mt-4 min-h-12 w-full rounded-full bg-brand font-semibold text-white disabled:opacity-50">
          {many ? `Sign with ${chosen.length} wallets` : "Sign in wallet"}
        </button>
      ) : (
        <button
          type="button"
          disabled={busy || chosen.length === 0 || previewAmount <= ZERO || tooLittle || sellTooMuch}
          onClick={preview}
          className="press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white disabled:opacity-50"
        >
          {busy && <span className="spinner" />}
          {step.name === "quoting" ? "Getting quote" : step.name === "running" ? "Working through your wallets" : chosen.length === 0 ? "Tick a wallet first" : "Get quote"}
        </button>
      )}
      {side === "sell" && first && previewAmount <= ZERO && held[first.address] !== undefined && step.name === "idle" && (
        <p className="mt-2 text-sm text-muted">
          {first.name} holds no {token.symbol} to sell.
        </p>
      )}
    </section>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}
