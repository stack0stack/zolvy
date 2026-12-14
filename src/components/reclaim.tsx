"use client";

import { PiggyBank } from "lucide-react";
import { useEffect, useState } from "react";
import { SOL_MINT } from "@/lib/address";
import { buildCloseAccounts, toBase64 } from "@/lib/keys";
import { movedAmount } from "@/lib/tx-watch";
import { useTxReceipt } from "./tx-receipt";
import { useWallet, type Entry } from "./wallet-provider";

type Empty = { address: string; mint: string; program: string; lamports: number };
type Found = { accounts: Empty[]; total: number; lamports: number };
type Step = { name: "idle" } | { name: "working"; note: string } | { name: "done"; signature: string; closed: number; sol: number } | { name: "error"; message: string };
const BATCH = 12;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? "The request did not go through.");
  return json;
}

/**
 * Every token a wallet has ever held left a small account behind, and each keeps a small SOL deposit
 * locked. This closes the ones that now hold nothing and returns that SOL to the wallet.
 */
export function Reclaim({ entry }: { entry: Entry }) {
  const { signAndSend, vault } = useWallet();
  const receipt = useTxReceipt();
  const [found, setFound] = useState<{ address: string; data: Found | null } | null>(null);
  const [step, setStep] = useState<Step>({ name: "idle" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<Found>(`/api/empty-accounts?address=${entry.address}`)
      .then((data) => {
        if (!cancelled) setFound({ address: entry.address, data });
      })
      .catch(() => {
        if (!cancelled) setFound({ address: entry.address, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [entry.address, round]);

  const current = found && found.address === entry.address ? found : null;
  const batch = current?.data?.accounts.slice(0, BATCH) ?? [];
  const sol = batch.reduce((sum, a) => sum + a.lamports, 0) / 1e9;
  const locked = vault !== "open" && entry.kind === "local";

  async function close() {
    setStep({ name: "working", note: "Building the transaction" });
    try {
      const { blockhash } = await api<{ blockhash: string }>("/api/blockhash", { method: "POST" });
      const tx = buildCloseAccounts(entry.address, batch, blockhash);
      const dry = await api<{ ok: boolean | null; reason?: string }>("/api/simulate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transaction: toBase64(tx) }) }).catch(() => ({ ok: null as boolean | null, reason: undefined }));
      if (dry.ok === false) throw new Error(`${dry.reason ?? "The network rejected this in a dry run."} Nothing was sent.`);
      setStep({ name: "working", note: "Sign in your wallet" });
      const signature = await signAndSend(tx, entry.id);
      setStep({ name: "working", note: "Confirming on Solana" });
      const closed = batch.length;
      const accounts = `${closed} empty ${closed === 1 ? "account" : "accounts"}`;
      const { outcome, answer } = await receipt.follow({
        kind: "reclaim",
        doing: `Closing ${accounts}.`,
        done: `Closed ${accounts}, checked against the Solana network.`,
        wallet: entry.name,
        owner: entry.address,
        signature,
        mints: [SOL_MINT],
        lines: (a) => [
          { label: "Accounts closed", value: String(closed) },
          { label: "SOL back", value: movedAmount(a, SOL_MINT, 9, "SOL") ?? `${sol.toLocaleString("en-US", { maximumFractionDigits: 6 })} SOL`, good: true },
        ],
      });
      if (outcome === "failed") throw new Error(`${answer?.reason ?? "Solana rejected it."} Nothing was closed.`);
      setStep({ name: "done", signature, closed, sol });
      setRound((n) => n + 1);
    } catch (e) {
      setStep({ name: "error", message: e instanceof Error && e.message.length < 200 ? e.message : "Nothing was closed. Try again." });
    }
  }

  return (
    <section id="reclaim" aria-labelledby="reclaim-title" className="rounded-card bg-card p-5">
      <h2 id="reclaim-title" className="flex items-center gap-2 font-semibold">
        <PiggyBank aria-hidden="true" className="size-[18px] text-muted" />
        SOL locked in empty accounts
      </h2>
      {!current && <div className="skeleton mt-3 h-14 w-full" aria-label="Looking for empty accounts" />}
      {current && !current.data && <p className="mt-1 text-sm text-muted">The Solana network did not answer. Open this page again in a moment.</p>}
      {current?.data && current.data.accounts.length === 0 && (
        <p className="mt-1 text-sm text-muted">
          Nothing to get back. This wallet has {current.data.total} token {current.data.total === 1 ? "account" : "accounts"} and none of them is empty.
        </p>
      )}
      {current?.data && current.data.accounts.length > 0 && (
        <>
          <p className="mt-1 text-sm">
            <span className="font-display text-2xl font-bold tracking-tight">{(current.data.lamports / 1e9).toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL</span>{" "}
            <span className="text-muted">
              sits in {current.data.accounts.length} empty token {current.data.accounts.length === 1 ? "account" : "accounts"}.
            </span>
          </p>
          <p className="mt-1 text-sm text-muted">Every token you ever held left a small account behind. Closing the empty ones returns the SOL they hold. If you buy that token again, a new account is made.</p>
          {locked && <p className="mt-2 text-sm text-caution">Unlock this wallet first.</p>}
          <button type="button" disabled={step.name === "working" || locked} onClick={close} className="press mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white disabled:opacity-50">
            {step.name === "working" && <span className="spinner" aria-hidden="true" />}
            {step.name === "working" ? step.note : `Close ${batch.length} and get ${sol.toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL back`}
          </button>
          {current.data.accounts.length > BATCH && <p className="mt-1 text-[12px] text-muted">{BATCH} fit in one transaction. Run it again for the rest.</p>}
        </>
      )}
      {step.name === "done" && (
        <p role="status" className="mt-2 text-sm text-up">
          Closed {step.closed} and returned {step.sol.toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL.{" "}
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
    </section>
  );
}
