"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set; a check mark is the receipt's confirmed state)
import { Check, Copy, ExternalLink, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { lamportsToSol, watchTx, type TxAnswer, type TxOutcome } from "@/lib/tx-watch";

/** What the transaction did. It names the receipt once Solana has confirmed it. */
export type ReceiptKind = "buy" | "sell" | "send" | "pay" | "limit" | "cancel" | "reclaim" | "revoke" | "open";
/** One line of what happened, as read from the confirmed transaction. good marks what arrived in the wallet. */
export type ReceiptLine = { label: string; value: string; good?: boolean };

/** One wallet's transaction, from the moment it was signed to what Solana says about it. */
export type ReceiptRow = {
  id: string;
  wallet: string;
  state: "signing" | "confirming" | "confirmed" | "failed" | "slow";
  signature?: string;
  lines?: ReceiptLine[];
  /** Network fee and the deposit a new account took, in SOL */
  fee?: number | null;
  deposit?: number | null;
  /** Unix seconds when the block was made */
  time?: number | null;
  reason?: string;
};

export type ReceiptState = {
  kind: ReceiptKind;
  /** Under the title while Solana confirms, such as "Buying JUP." */
  doing: string;
  /** Under the title once confirmed, such as "Bought JUP, checked against the Solana network." */
  done: string;
  /** Whose account a deposit sits in and when it comes back */
  depositNote?: string;
  rows: ReceiptRow[];
};

const DONE_TITLE: Record<ReceiptKind, string> = {
  buy: "Buy confirmed",
  sell: "Sell confirmed",
  send: "Send confirmed",
  pay: "Payment sent",
  limit: "Limit order placed",
  cancel: "Order cancelled",
  reclaim: "SOL reclaimed",
  revoke: "Permissions removed",
  open: "USDC account opened",
};

const sol = (v: number) => `${v.toLocaleString("en-US", { maximumSignificantDigits: 4 })} SOL`;
const shortSig = (s: string) => `${s.slice(0, 6)}...${s.slice(-6)}`;
const when = (t: number) =>
  new Date(t * 1000).toLocaleString("en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const solscan = (s: string) => `https://solscan.io/tx/${s}`;

/** The headline for all the rows together: done only when every wallet is done. */
function headline(kind: ReceiptKind, rows: ReceiptRow[]): { title: string; tone: "up" | "down" | "wait" } {
  const done = rows.filter((r) => r.state === "confirmed").length;
  const failed = rows.filter((r) => r.state === "failed").length;
  if (done === rows.length) return { title: DONE_TITLE[kind], tone: "up" };
  if (failed === rows.length) return { title: "Failed on Solana", tone: "down" };
  if (rows.some((r) => r.state === "signing" || r.state === "confirming")) return { title: "Confirming on Solana", tone: "wait" };
  if (rows.some((r) => r.state === "slow")) return { title: "Sent. Solana has not confirmed it yet", tone: "wait" };
  return { title: `${done} of ${rows.length} confirmed`, tone: done ? "up" : "down" };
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

function Row({ row, depositNote, many }: { row: ReceiptRow; depositNote?: string; many: boolean }) {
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
          {(row.lines ?? []).map((line) => (
            <div key={line.label} className="contents">
              <dt className="text-muted">{line.label}</dt>
              <dd className={`text-right font-semibold tabular-nums ${line.good ? "text-up" : ""}`}>{line.value}</dd>
            </div>
          ))}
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
              {depositNote && <dd className="col-span-2 -mt-1 text-[13px] text-muted">{depositNote}</dd>}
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
              ? `Nothing moved${row.fee ? ` except the network fee of ${sol(row.fee)}` : ""}.`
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
 * The receipt over the page after a transaction is sent: it waits for Solana's confirmation and then shows what really
 * moved, the fee, the time and the transaction, with Solscan as the proof. Escape, Done or a tap outside closes it.
 */
export function TxReceipt({ kind, doing, done, depositNote, rows, onClose }: ReceiptState & { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);
  const { title, tone } = headline(kind, rows);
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

  // Drawn at the end of the page body: the panels sit in sticky columns, which would trap the receipt under the chart.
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
            <p className="mt-0.5 text-sm text-muted">{tone === "up" ? done : tone === "down" ? "Read from the Solana network." : doing}</p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          {rows.map((row) => (
            <Row key={row.id} row={row} depositNote={depositNote} many={many} />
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

/** One sent transaction to follow: what it is, how to word it, and how to read its lines from the confirmed transaction. */
export type Follow = {
  kind: ReceiptKind;
  doing: string;
  done: string;
  depositNote?: string;
  wallet: string;
  owner: string;
  signature: string;
  mints: string[];
  lines: (answer: TxAnswer | null) => ReceiptLine[];
};

/**
 * The receipt for a part of the app that sends one transaction at a time (send, limit order, cancel, reclaim). follow()
 * opens it at once and follows the transaction on Solana; it answers how it ended. view goes anywhere in the part's JSX.
 */
export function useTxReceipt() {
  const [state, setState] = useState<ReceiptState | null>(null);
  const [open, setOpen] = useState(false);

  const follow = useCallback(async (f: Follow): Promise<{ outcome: TxOutcome; answer: TxAnswer | null }> => {
    const id = f.signature;
    setState({ kind: f.kind, doing: f.doing, done: f.done, depositNote: f.depositNote, rows: [{ id, wallet: f.wallet, state: "confirming", signature: f.signature }] });
    setOpen(true);
    const update = (p: Partial<ReceiptRow>) => setState((prev) => (prev ? { ...prev, rows: prev.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) } : prev));
    const result = await watchTx(f.signature, f.owner, f.mints, () => update({ state: "slow" }));
    if (result.outcome === "failed") update({ state: "failed", reason: result.answer?.reason, fee: lamportsToSol(result.answer?.fee) });
    if (result.outcome === "confirmed") {
      update({
        state: "confirmed",
        lines: f.lines(result.answer),
        fee: lamportsToSol(result.answer?.fee),
        deposit: lamportsToSol(result.answer?.deposit || null),
        time: result.answer?.time ?? null,
      });
    }
    return result;
  }, []);
  const reopen = useCallback(() => setOpen(true), []);
  const view = state && open ? <TxReceipt {...state} onClose={() => setOpen(false)} /> : null;
  return { follow, view, saved: state != null, reopen };
}
