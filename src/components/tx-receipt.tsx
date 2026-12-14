"use client";

import { Check, Copy, ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** One wallet's swap, from the moment it was signed to what Solana says about it. */
export type ReceiptRow = {
  id: string;
  wallet: string;
  state: "signing" | "confirming" | "confirmed" | "failed" | "slow";
  signature?: string;
  /** What left the wallet and what arrived, as read from the confirmed transaction */
  out?: string;
  in?: string;
  /** Network fee and the refundable deposit for a new token account, in SOL */
  fee?: number | null;
  deposit?: number | null;
  /** Unix seconds when the block was made */
  time?: number | null;
  reason?: string;
};

const sol = (v: number) => `${v.toLocaleString("en-US", { maximumSignificantDigits: 4 })} SOL`;
const shortSig = (s: string) => `${s.slice(0, 6)}...${s.slice(-6)}`;
const when = (t: number) =>
  new Date(t * 1000).toLocaleString("en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const solscan = (s: string) => `https://solscan.io/tx/${s}`;

/** The headline for all the rows together: done only when every wallet is done. */
function headline(side: "buy" | "sell", rows: ReceiptRow[]): { title: string; tone: "up" | "down" | "wait" } {
  const done = rows.filter((r) => r.state === "confirmed").length;
  const failed = rows.filter((r) => r.state === "failed").length;
  if (done === rows.length) return { title: side === "buy" ? "Buy confirmed" : "Sell confirmed", tone: "up" };
  if (failed === rows.length) return { title: "Swap failed on Solana", tone: "down" };
  if (rows.some((r) => r.state === "signing" || r.state === "confirming")) return { title: "Confirming on Solana", tone: "wait" };
  if (rows.some((r) => r.state === "slow")) return { title: "Sent. Solana has not confirmed it yet", tone: "wait" };
  return { title: `${done} of ${rows.length} swaps confirmed`, tone: done ? "up" : "down" };
}

function CopySignature({ signature }: { signature: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(signature).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        });
      }}
      className="press inline-flex min-h-9 items-center gap-1.5 rounded-full bg-raised px-3 text-[13px] font-semibold"
    >
      {copied ? <Check aria-hidden="true" className="size-4 text-up" /> : <Copy aria-hidden="true" className="size-4" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function Row({ row, side, symbol, many }: { row: ReceiptRow; side: "buy" | "sell"; symbol: string; many: boolean }) {
  return (
    <div className={many ? "rounded-xl bg-raised/60 p-3" : ""}>
      {many && <p className="mb-2 text-sm font-semibold">{row.wallet}</p>}
      {(row.state === "signing" || row.state === "confirming") && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <span aria-hidden="true" className="spinner" />
          {row.state === "signing" ? "Waiting for the wallet to sign." : "Sent. Waiting for Solana to confirm it, usually a few seconds."}
        </p>
      )}
      {row.state === "confirmed" && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
          <dt className="text-muted">{side === "buy" ? "You paid" : `You sold`}</dt>
          <dd className="text-right font-semibold tabular-nums">{row.out ?? "Not read"}</dd>
          <dt className="text-muted">You got</dt>
          <dd className="text-right font-semibold tabular-nums text-up">{row.in ?? "Not read"}</dd>
          {row.fee != null && (
            <>
              <dt className="text-muted">Network fee</dt>
              <dd className="text-right tabular-nums">{sol(row.fee)}</dd>
            </>
          )}
          {row.deposit ? (
            <>
              <dt className="text-muted">Account deposit</dt>
              <dd className="text-right tabular-nums">{sol(row.deposit)}</dd>
              <dd className="col-span-2 -mt-1 text-[13px] text-muted">A new {symbol} account in your wallet holds this. You get it back when the account is closed.</dd>
            </>
          ) : null}
          {row.time ? (
            <>
              <dt className="text-muted">Confirmed</dt>
              <dd className="text-right tabular-nums">{when(row.time)}</dd>
            </>
          ) : null}
        </dl>
      )}
      {row.state === "failed" && (
        <div className="text-[15px]">
          <p className="font-semibold text-down">{row.reason ?? "Solana rejected this transaction."}</p>
          <p className="mt-1 text-sm text-muted">
            {row.signature
              ? `The tokens were not swapped.${row.fee ? ` The network still took its fee of ${sol(row.fee)}.` : ""}`
              : "Nothing was sent from this wallet, so no fee was taken."}
          </p>
        </div>
      )}
      {row.state === "slow" && (
        <p className="text-sm text-muted">
          Solana has not confirmed it after 90 seconds. That can happen when the network is busy. This keeps checking by itself, and Solscan shows it too.
        </p>
      )}
      {row.signature && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <div className="min-w-0">
            <p className="text-[12px] text-muted">Transaction</p>
            <p className="font-mono text-sm">{shortSig(row.signature)}</p>
          </div>
          <div className="flex items-center gap-2">
            <CopySignature signature={row.signature} />
            {many && (
              <a href={solscan(row.signature)} target="_blank" rel="noopener" className="text-sm font-semibold text-brand-text underline underline-offset-2">
                Solscan
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The receipt over the page after a swap is sent: it waits for Solana's confirmation and then shows what really moved, the
 * fee, the time and the transaction, with Solscan as the proof. Escape, Done or a tap outside closes it.
 */
export function TxReceipt({ side, symbol, rows, onClose }: { side: "buy" | "sell"; symbol: string; rows: ReceiptRow[]; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);
  const { title, tone } = headline(side, rows);
  const first = rows.find((r) => r.signature)?.signature;
  const many = rows.length > 1;

  // Kept in a ref: the rows change every second or two while Solana confirms, and focus must not jump each time.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    main.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>("a[href], button")];
      if (items.length === 0) return;
      const head = items[0];
      const tail = items[items.length - 1];
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  // Drawn at the end of the page body: the swap panel sits in a sticky column, which would trap the receipt under the chart.
  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) close.current();
      }}
    >
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="receipt-title" className="sheet-in max-h-full w-full max-w-[440px] overflow-y-auto rounded-card bg-card p-5 shadow-xl sm:p-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className={`grid size-11 shrink-0 place-items-center rounded-full ${tone === "up" ? "bg-up/15 text-up" : tone === "down" ? "bg-down/15 text-down" : "bg-raised"}`}
          >
            {tone === "up" ? <Check className="size-6" strokeWidth={2.6} /> : tone === "down" ? <X className="size-6" strokeWidth={2.6} /> : <span className="spinner" />}
          </span>
          <div className="min-w-0" aria-live="polite">
            <h2 id="receipt-title" className="font-display text-[22px] leading-tight font-bold tracking-tight">
              {title}
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              {tone === "up" ? `${side === "buy" ? "Bought" : "Sold"} ${symbol}, checked against the Solana network.` : tone === "down" ? "Read from the Solana network." : `${side === "buy" ? "Buying" : "Selling"} ${symbol}.`}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          {rows.map((row) => (
            <Row key={row.id} row={row} side={side} symbol={symbol} many={many} />
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {first ? (
            <a
              ref={(el) => {
                main.current = el;
              }}
              href={solscan(first)}
              target="_blank"
              rel="noopener"
              className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-4 font-semibold whitespace-nowrap text-white"
            >
              View on Solscan
              <ExternalLink aria-hidden="true" className="size-4" />
            </a>
          ) : (
            <span className="hidden sm:block" />
          )}
          <button
            ref={(el) => {
              if (!first) main.current = el;
            }}
            type="button"
            onClick={() => close.current()}
            className="press min-h-12 rounded-full bg-raised px-4 font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
