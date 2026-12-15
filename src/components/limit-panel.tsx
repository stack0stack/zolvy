"use client";

import { Target, X } from "lucide-react";
import { useEffect, useState } from "react";
import { usd } from "@/lib/format";
import { movedAmount } from "@/lib/tx-watch";
import { useTxReceipt } from "./tx-receipt";
import { useWallet } from "./wallet-provider";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
type Token = { address: string; symbol: string; decimals: number };
type Order = { key: string; inputMint: string; outputMint: string; making: string; taking: string; left: string; createdAt: string };
type Step = { name: "idle" } | { name: "working"; note: string } | { name: "done"; signature: string; what: string } | { name: "error"; message: string };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? "The request did not go through. Try again.");
  return json;
}
const post = (body: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const digits = (v: string, max: number) => v.replace(/[^0-9.]/g, "").slice(0, max);

/**
 * A limit order through Jupiter: buy when the price falls to a level, or sell when it rises to one
 * (a take profit). Orders settle in USDC, so the dollar level set is the level that fills. Jupiter keeps
 * the order and fills it when the price is reached, whether Zolvy is open or not.
 */
export function LimitPanel({ token, price }: { token: Token; price: number | null }) {
  const { active, signAndSend, vault } = useWallet();
  const receipt = useTxReceipt();
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [target, setTarget] = useState("");
  const [dollars, setDollars] = useState("20");
  const [share, setShare] = useState(50);
  const [held, setHeld] = useState<{ token: bigint; usdc: number } | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [step, setStep] = useState<Step>({ name: "idle" });
  const [round, setRound] = useState(0);
  const address = active?.address ?? null;

  useEffect(() => {
    if (!open || !address) return;
    let cancelled = false;
    Promise.all([
      api<{ raw: string }>(`/api/balance?address=${address}&mint=${token.address}`).catch(() => ({ raw: "0" })),
      api<{ raw: string }>(`/api/balance?address=${address}&mint=${USDC}`).catch(() => ({ raw: "0" })),
      api<{ orders: Order[] }>(`/api/limit?user=${address}`).catch(() => ({ orders: [] as Order[] })),
    ]).then(([mine, cash, list]) => {
      if (cancelled) return;
      setHeld({ token: BigInt(mine.raw), usdc: Number(cash.raw) / 1e6 });
      setOrders(list.orders.filter((o) => o.inputMint === token.address || o.outputMint === token.address));
    });
    return () => {
      cancelled = true;
    };
  }, [open, address, token.address, round]);

  const level = Number(target);
  const spend = Number(dollars);
  const selling = held ? (held.token * BigInt(share)) / BigInt(100) : BigInt(0);
  const sellingUnits = Number(selling) / 10 ** token.decimals;
  const worth = side === "buy" ? spend : sellingUnits * level;
  const wrongSide = price != null && level > 0 && (side === "buy" ? level >= price : level <= price);
  const short = side === "buy" ? held != null && spend > held.usdc : held != null && selling <= BigInt(0);
  const locked = vault !== "open" && active?.kind === "local";
  const ready = Boolean(address) && level > 0 && worth >= 5 && !short && !locked && step.name !== "working";
  const steps = side === "buy" ? [0.9, 0.75, 0.5] : [1.25, 2, 5];

  async function sign(transaction: string, note: string): Promise<string> {
    const dry = await api<{ ok: boolean | null; reason?: string }>("/api/simulate", post({ transaction })).catch(() => ({ ok: null as boolean | null, reason: undefined }));
    if (dry.ok === false) throw new Error(`${dry.reason ?? "The network rejected this in a dry run."} Nothing was sent.`);
    setStep({ name: "working", note });
    return signAndSend(Uint8Array.from(atob(transaction), (c) => c.charCodeAt(0)), active?.id);
  }

  async function place() {
    if (!address) return;
    setStep({ name: "working", note: "Building the order" });
    try {
      const body =
        side === "buy"
          ? { inputMint: USDC, outputMint: token.address, makingAmount: String(Math.floor(spend * 1e6)), takingAmount: String(BigInt(Math.floor((spend / level) * 10 ** Math.min(token.decimals, 9))) * BigInt(10) ** BigInt(Math.max(0, token.decimals - 9))) }
          : { inputMint: token.address, outputMint: USDC, makingAmount: selling.toString(), takingAmount: String(Math.floor(sellingUnits * level * 1e6)) };
      const built = await api<{ transaction: string }>("/api/limit", post({ action: "create", maker: address, ...body }));
      const signature = await sign(built.transaction, "Sign in your wallet");
      setStep({ name: "working", note: "Confirming on Solana" });
      const what = `${side === "buy" ? "Buy" : "Sell"} ${token.symbol} at ${usd(level)}`;
      const putIn = side === "buy" ? { mint: USDC, decimals: 6, symbol: "USDC", planned: `${spend} USDC` } : { mint: token.address, decimals: token.decimals, symbol: token.symbol, planned: `${sellingUnits.toLocaleString("en-US", { maximumSignificantDigits: 6 })} ${token.symbol}` };
      const { outcome, answer } = await receipt.follow({
        kind: "limit",
        doing: `Placing the order: ${what}.`,
        done: `${what}. It waits at Jupiter and fills when the price gets there.`,
        depositNote: "Held by the order's own account. It comes back when the order fills or is cancelled.",
        wallet: active?.name ?? "Wallet",
        owner: address,
        signature,
        mints: [putIn.mint],
        lines: (a) => [
          { label: "Order", value: what },
          { label: "Order size", value: movedAmount(a, putIn.mint, putIn.decimals, putIn.symbol) ?? putIn.planned },
        ],
      });
      if (outcome === "failed") throw new Error(`${answer?.reason ?? "Solana rejected the order."} The order was not placed.`);
      setStep({ name: "done", signature, what: `${side === "buy" ? "Buy" : "Sell"} order placed at ${usd(level)}.` });
      setRound((n) => n + 1);
    } catch (e) {
      setStep({ name: "error", message: e instanceof Error && e.message.length < 200 ? e.message : "The order was not placed. Nothing was sent." });
    }
  }

  async function cancel(order: Order) {
    if (!address) return;
    setStep({ name: "working", note: "Building the cancel" });
    try {
      const built = await api<{ transaction: string }>("/api/limit", post({ action: "cancel", maker: address, order: order.key }));
      const signature = await sign(built.transaction, "Sign the cancel in your wallet");
      setStep({ name: "working", note: "Confirming on Solana" });
      const back = order.inputMint === USDC ? { decimals: 6, symbol: "USDC" } : order.inputMint === token.address ? { decimals: token.decimals, symbol: token.symbol } : { decimals: 9, symbol: "SOL" };
      const { outcome, answer } = await receipt.follow({
        kind: "cancel",
        doing: "Cancelling the order.",
        done: "What the order held is back in your wallet, checked against the Solana network.",
        wallet: active?.name ?? "Wallet",
        owner: address,
        signature,
        mints: [order.inputMint],
        lines: (a) => [{ label: "Back in your wallet", value: movedAmount(a, order.inputMint, back.decimals, back.symbol) ?? "Not read", good: true }],
      });
      if (outcome === "failed") throw new Error(`${answer?.reason ?? "Solana rejected the cancel."} The order is still open.`);
      setStep({ name: "done", signature, what: "Order cancelled. What it held is back in your wallet." });
      setRound((n) => n + 1);
    } catch (e) {
      setStep({ name: "error", message: e instanceof Error && e.message.length < 200 ? e.message : "The order was not cancelled." });
    }
  }

  return (
    <section id="limit" aria-labelledby="limit-title" className="rounded-card bg-card p-5">
      <button type="button" aria-expanded={open} aria-controls="limit-body" onClick={() => setOpen((v) => !v)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
        <span id="limit-title" className="flex items-center gap-2 font-semibold">
          <Target aria-hidden="true" className="size-[18px] text-brand-text" />
          Limit order and take profit
        </span>
        <span className="text-sm font-semibold text-brand-text">{open ? "Hide" : "Open"}</span>
      </button>
      {!open && <p className="text-sm text-muted">Buy {token.symbol} when it falls to a price, or sell when it rises to one. The order waits at Jupiter, so the app can be closed.</p>}
      {open && (
        <div id="limit-body" className="pop-in mt-2">
          <div role="group" aria-label="Kind of order" className="grid grid-cols-2 gap-1 rounded-full bg-raised p-1">
            {(["buy", "sell"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={side === s}
                onClick={() => {
                  setSide(s);
                  setTarget("");
                  setStep({ name: "idle" });
                }}
                className={`press min-h-11 rounded-full text-sm font-semibold ${side === s ? "bg-card" : "text-muted"}`}
              >
                {s === "buy" ? "Buy lower" : "Sell higher"}
              </button>
            ))}
          </div>
          <label htmlFor="limit-price" className="mt-3 block text-sm text-muted">
            {side === "buy" ? "Buy when the price falls to" : "Sell when the price rises to"} (now {price != null ? usd(price) : "no data"})
          </label>
          <div className="mt-1 flex items-center rounded-[14px] border border-line bg-canvas px-3 focus-within:border-brand-text">
            <span aria-hidden="true" className="text-muted">$</span>
            <input id="limit-price" inputMode="decimal" value={target} onChange={(e) => setTarget(digits(e.target.value, 20))} placeholder="0.00" className="min-h-12 w-full bg-transparent px-2 text-base outline-none" />
          </div>
          {price != null && (
            <div className="mt-2 flex gap-1.5">
              {steps.map((s) => (
                <button key={s} type="button" onClick={() => setTarget(String(Number((price * s).toPrecision(4))))} className="press min-h-9 flex-1 rounded-full bg-raised text-[13px] font-semibold">
                  {s >= 2 ? `${s}x` : `${s > 1 ? "+" : "-"}${Math.round(Math.abs(s - 1) * 100)}%`}
                </button>
              ))}
            </div>
          )}
          {side === "buy" ? (
            <>
              <label htmlFor="limit-usd" className="mt-3 block text-sm text-muted">
                Spend, in USDC{held ? ` (you have ${held.usdc.toLocaleString("en-US", { maximumFractionDigits: 2 })})` : ""}
              </label>
              <div className="mt-1 flex items-center rounded-[14px] border border-line bg-canvas px-3 focus-within:border-brand-text">
                <span aria-hidden="true" className="text-muted">$</span>
                <input id="limit-usd" inputMode="decimal" value={dollars} onChange={(e) => setDollars(digits(e.target.value, 9))} className="min-h-12 w-full bg-transparent px-2 text-base outline-none" />
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted">Share of your {token.symbol} to sell{held ? ` (you hold ${(Number(held.token) / 10 ** token.decimals).toLocaleString("en-US", { maximumSignificantDigits: 6 })})` : ""}</p>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {[25, 50, 100].map((v) => (
                  <button key={v} type="button" aria-pressed={share === v} onClick={() => setShare(v)} className={`press min-h-10 rounded-full text-sm font-semibold ${share === v ? "bg-text text-canvas" : "bg-raised"}`}>
                    {v === 100 ? "All" : `${v}%`}
                  </button>
                ))}
              </div>
            </>
          )}
          {level > 0 && worth > 0 && (
            <p className="mt-3 rounded-xl bg-raised p-3 text-sm">
              {side === "buy"
                ? `If ${token.symbol} falls to ${usd(level)}, ${usd(spend)} of USDC buys about ${(spend / level).toLocaleString("en-US", { maximumSignificantDigits: 6 })} ${token.symbol}.`
                : `If ${token.symbol} rises to ${usd(level)}, ${sellingUnits.toLocaleString("en-US", { maximumSignificantDigits: 6 })} ${token.symbol} sells for about ${usd(worth)} of USDC.`}
            </p>
          )}
          {!address && <p className="mt-2 text-sm text-muted">Add a wallet on the Wallet page to place an order.</p>}
          {locked && <p className="mt-2 text-sm text-caution">Unlock your saved wallet on the Wallet page first.</p>}
          {wrongSide && <p className="mt-2 text-sm text-caution">{side === "buy" ? "That is not below the price now, so the order would fill straight away." : "That is not above the price now, so the order would fill straight away."}</p>}
          {level > 0 && worth > 0 && worth < 5 && <p className="mt-2 text-sm text-caution">Jupiter takes orders worth $5 or more.</p>}
          {short && <p className="mt-2 text-sm text-down">{side === "buy" ? "This wallet does not hold that much USDC. Limit buys are paid in USDC." : `This wallet holds no ${token.symbol} to sell.`}</p>}
          <button type="button" disabled={!ready} onClick={place} className="press mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white disabled:opacity-50">
            {step.name === "working" && <span className="spinner" aria-hidden="true" />}
            {step.name === "working" ? step.note : side === "buy" ? "Place buy order" : "Place sell order"}
          </button>
          {step.name === "done" && (
            <p role="status" className="mt-2 text-sm text-up">
              {step.what}{" "}
              <a href={`https://solscan.io/tx/${step.signature}`} target="_blank" rel="noopener" className="font-semibold underline underline-offset-2">See it on Solscan</a>
            </p>
          )}
          {step.name === "error" && <p role="alert" className="mt-2 text-sm text-down">{step.message}</p>}
          {receipt.saved && step.name !== "working" && (
            <button type="button" onClick={receipt.reopen} className="press mt-2 min-h-10 rounded-full bg-raised px-4 text-sm font-semibold">
              Open the receipt
            </button>
          )}
          {receipt.view}

          <h3 className="mt-4 text-sm font-semibold">Open orders for {token.symbol}</h3>
          {!address ? (
            <p className="text-sm text-muted">None, with no wallet added.</p>
          ) : orders === null ? (
            <div className="skeleton mt-2 h-10 w-full" aria-label="Loading orders" />
          ) : orders.length === 0 ? (
            <p className="text-sm text-muted">No order is waiting.</p>
          ) : (
            <ul>
              {orders.map((o) => {
                const buying = o.outputMint === token.address;
                const making = Number(o.making);
                const taking = Number(o.taking);
                const at = buying ? making / taking : taking / making;
                return (
                  <li key={o.key} className="flex min-h-12 items-center justify-between gap-2 border-b border-line text-sm last:border-b-0">
                    <span>
                      <span className={`font-semibold ${buying ? "text-up" : "text-down"}`}>{buying ? "Buy" : "Sell"}</span> at {Number.isFinite(at) ? usd(at) : "a set price"}
                      <span className="block text-[12px] text-muted">{buying ? `${usd(making)} of USDC` : `${making.toLocaleString("en-US", { maximumSignificantDigits: 6 })} ${token.symbol}`}</span>
                    </span>
                    <button type="button" disabled={step.name === "working"} onClick={() => cancel(o)} className="press flex min-h-9 items-center gap-1 rounded-full bg-raised px-3 font-semibold disabled:opacity-50">
                      <X aria-hidden="true" className="size-3.5" />
                      Cancel
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-[12px] text-muted">Orders are held and filled by Jupiter. They settle in USDC, can fill in parts, and may never fill. What an order holds is locked until it fills or you cancel it.</p>
        </div>
      )}
    </section>
  );
}
