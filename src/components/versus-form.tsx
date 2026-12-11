"use client";

import { Swords } from "lucide-react";
import { useNavigate } from "./nav-progress";
import { useState } from "react";
import { isAddress } from "@/lib/address";
import { shortAddress } from "@/lib/format";
import { useFollows } from "./copy";
import { WalletAvatar } from "./wallet-avatar";
import { useWallet } from "./wallet-provider";

type Pick = { address: string; name: string };

/** Two address boxes and a list of wallets to drop into them: the reader's own, the ones they follow, and today's top traders. */
export function VersusForm({ a, b, top }: { a: string; b: string; top: Pick[] }) {
  const navigate = useNavigate();
  const { entries } = useWallet();
  const { follows } = useFollows();
  const [left, setLeft] = useState(a);
  const [right, setRight] = useState(b);
  const okLeft = isAddress(left.trim());
  const okRight = isAddress(right.trim());
  const same = okLeft && left.trim() === right.trim();
  const picks: Pick[] = [...entries.map((e) => ({ address: e.address, name: e.name })), ...follows.map((f) => ({ address: f.address, name: f.name })), ...top].filter((p, i, all) => all.findIndex((x) => x.address === p.address) === i).slice(0, 14);
  const drop = (address: string) => {
    if (!left.trim() || (okLeft && okRight)) {
      setLeft(address);
      if (okLeft && okRight) setRight("");
    } else setRight(address);
  };
  const field = "min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 font-mono text-base outline-none focus-visible:border-brand-text";

  return (
    <form
      className="rounded-card bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (okLeft && okRight && !same) {
          const href = `/versus?a=${left.trim()}&b=${right.trim()}`;
          navigate(href);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          First wallet
          <input value={left} onChange={(e) => setLeft(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Paste a Solana address" className={`${field} mt-1.5`} />
        </label>
        <label className="text-sm font-medium">
          Second wallet
          <input value={right} onChange={(e) => setRight(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Paste a Solana address" className={`${field} mt-1.5`} />
        </label>
      </div>
      {same && <p className="mt-2 text-sm text-down">Those are the same wallet. Pick two different ones.</p>}
      {picks.length > 0 && (
        <div className="mt-3">
          <p className="text-sm text-muted">Or tap two of these:</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {picks.map((p) => {
              const on = p.address === left.trim() || p.address === right.trim();
              return (
                <li key={p.address}>
                  <button type="button" aria-pressed={on} onClick={() => drop(p.address)} title={shortAddress(p.address)} className={`press flex min-h-10 items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-sm font-semibold ${on ? "bg-brand text-white" : "bg-raised"}`}>
                    <WalletAvatar address={p.address} size={26} />
                    {p.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <button type="submit" disabled={!okLeft || !okRight || same} className="press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white disabled:opacity-50">
        <Swords aria-hidden="true" className="size-4" />
        Compare these two
      </button>
    </form>
  );
}
