"use client";

import { ShieldCheck, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { shortAddress } from "@/lib/format";
import { buildRevoke, toBase64 } from "@/lib/keys";
import { Logo } from "./token-input";
import { useTxReceipt } from "./tx-receipt";
import { StillTrying, useLoad } from "./use-load";
import { useWallet } from "./wallet-provider";

type Row = { account: string; program: string; mint: string; delegate: string; allowed: string; held: string; symbol: string; image: string | null };
type Found = { owner: string; checked: number; rows: Row[] };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? "The request did not go through.");
  return json;
}

/**
 * Apps a wallet once allowed to move its tokens (SPL delegates). A forgotten permission is how many wallets get drained,
 * so each one is listed with what it may move, and one button takes them all back.
 */
export function Permissions() {
  const { active, vault, signAndSend } = useWallet();
  const receipt = useTxReceipt();
  const [round, setRound] = useState(0);
  const load = useLoad<Found>(active ? `/api/permissions?owner=${active.address}&r=${round}` : null);
  const [step, setStep] = useState<{ name: "idle" | "working" } | { name: "error"; message: string }>({ name: "idle" });
  const data = load.data && active && load.data.owner === active.address ? load.data : null;
  const locked = active?.kind === "local" && vault !== "open";

  async function revoke() {
    if (!active || !data?.rows.length) return;
    setStep({ name: "working" });
    try {
      const hash = await api<{ blockhash: string }>("/api/blockhash", { method: "POST" });
      const tx = buildRevoke(active.address, data.rows.map((r) => ({ address: r.account, program: r.program })), hash.blockhash);
      const dry = await api<{ ok: boolean | null; reason?: string }>("/api/simulate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transaction: toBase64(tx) }) }).catch(() => ({ ok: null as boolean | null, reason: undefined }));
      if (dry.ok === false) throw new Error(`${dry.reason ?? "The network rejected this in a dry run."} Nothing was sent.`);
      const signature = await signAndSend(tx, active.id);
      const count = Math.min(12, data.rows.length);
      const { outcome, answer } = await receipt.follow({
        kind: "revoke",
        doing: `Removing ${count} permission${count === 1 ? "" : "s"}.`,
        done: "No app can move these tokens any more, checked against the Solana network.",
        wallet: active.name,
        owner: active.address,
        signature,
        mints: [],
        lines: () => [{ label: "Permissions removed", value: String(count), good: true }, { label: "Tokens moved", value: "None" }],
      });
      if (outcome === "failed") throw new Error(`${answer?.reason ?? "Solana rejected it."} Nothing changed.`);
      setStep({ name: "idle" });
      setRound((r) => r + 1);
    } catch (e) {
      const message = e instanceof Error && e.message.length < 200 ? e.message : "";
      setStep({ name: "error", message: message || "The wallet did not sign. Nothing changed." });
    }
  }

  if (!active) {
    return (
      <div className="rounded-card bg-card p-5">
        <p className="font-semibold">Connect a wallet to check its permissions.</p>
        <Link href="/profile" className="press mt-3 inline-flex min-h-12 items-center rounded-full bg-brand px-5 font-semibold text-white">Connect or create a wallet</Link>
      </div>
    );
  }
  if (!data) {
    return load.failed && load.final ? (
      <p className="rounded-card bg-card p-5 font-semibold text-down">{load.message}</p>
    ) : (
      <div className="space-y-2" aria-label="Checking permissions">
        <div className="skeleton h-32 rounded-card" />
        {load.failed >= 2 && <StillTrying retry={load.retry}>Solana is slow to answer. Still trying.</StillTrying>}
      </div>
    );
  }
  return (
    <section className="rounded-card bg-card p-5" aria-labelledby="perm-title">
      {data.rows.length === 0 ? (
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-up/15 text-up"><ShieldCheck aria-hidden="true" className="size-6" /></span>
          <div>
            <h2 id="perm-title" className="text-lg font-bold">No app can move your tokens</h2>
            <p className="mt-1 text-sm text-muted">Checked {data.checked} token account{data.checked === 1 ? "" : "s"} in {active.name}. None has given another address permission to move tokens out.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-caution/15 text-caution"><ShieldAlert aria-hidden="true" className="size-6" /></span>
            <div>
              <h2 id="perm-title" className="text-lg font-bold">{data.rows.length} permission{data.rows.length === 1 ? "" : "s"} to move your tokens</h2>
              <p className="mt-1 text-sm text-muted">Another address can move these tokens out of {active.name} without asking again. If you do not use that app any more, remove the permission.</p>
            </div>
          </div>
          <ul className="mt-3">
            {data.rows.map((r) => (
              <li key={r.account} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                <Logo image={r.image} letter={r.symbol.slice(0, 1)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.symbol}</p>
                  <p className="text-[13px] text-muted tabular-nums">
                    Up to {Number(r.allowed).toLocaleString("en-US", { maximumSignificantDigits: 8 })} by{" "}
                    <a href={`https://solscan.io/account/${r.delegate}`} target="_blank" rel="noopener" className="underline underline-offset-2">{shortAddress(r.delegate)}</a>
                  </p>
                </div>
                <span className="shrink-0 text-right text-sm text-muted tabular-nums">You hold {Number(r.held).toLocaleString("en-US", { maximumSignificantDigits: 8 })}</span>
              </li>
            ))}
          </ul>
          {locked && <p className="mt-3 rounded-xl bg-raised p-3 text-sm">Your saved wallet is locked. <Link href="/profile#wallets" className="font-semibold text-brand-text underline underline-offset-2">Unlock it on the Wallet page</Link>, then come back.</p>}
          {step.name === "error" && <p role="alert" className="mt-3 text-sm font-semibold text-down">{step.message}</p>}
          <button type="button" onClick={revoke} disabled={locked || step.name === "working"} className="press mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 font-semibold text-white disabled:opacity-50 sm:w-auto">
            {step.name === "working" && <span aria-hidden="true" className="spinner" />}
            {step.name === "working" ? "Removing" : `Remove ${data.rows.length > 12 ? "12" : data.rows.length === 1 ? "the" : "all"} permission${data.rows.length === 1 ? "" : "s"}`}
          </button>
          <p className="mt-2 text-[13px] text-muted">Your tokens stay where they are. Only the permission goes. A dry run checks it first.</p>
        </>
      )}
      {receipt.view}
    </section>
  );
}
