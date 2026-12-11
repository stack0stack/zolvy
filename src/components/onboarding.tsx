"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useStoredList } from "@/lib/store";
import { useFollows } from "./copy";
import { useWallet } from "./wallet-provider";
import { useWatchlist } from "./watchlist";

/** Three first steps for a new user. Each one ticks itself off, and the card can be dismissed. */
export function Onboarding() {
  const { entries, ready } = useWallet();
  const { list: watched } = useWatchlist();
  const { follows } = useFollows();
  const { list: dismissed, update } = useStoredList<string>("zolvy.onboarding.v1", 1);
  const steps = [
    { done: entries.length > 0, href: "/profile", title: "Add a wallet", note: "Connect the one you use, or make a new one here." },
    { done: watched.length > 0, href: "/scan", title: "Check a token and watch it", note: "Paste an address, read the risk score and the checks, tap Watch." },
    { done: follows.length > 0, href: "/traders", title: "Follow a trader", note: "See what they buy and sell, and copy a trade yourself." },
  ];
  const left = steps.filter((s) => !s.done).length;
  if (!ready || dismissed.length > 0 || left === 0) return null;
  return (
    <section aria-labelledby="start-title" className="anim-in mb-4 rounded-card bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="start-title" className="font-display text-lg font-bold tracking-tight">Three steps to get going</h2>
          <p className="text-sm text-muted">{3 - left} of 3 done.</p>
        </div>
        <button type="button" aria-label="Hide these steps" onClick={() => update(() => ["hidden"])} className="press grid size-11 shrink-0 place-items-center rounded-full bg-raised">
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
      <ol className="mt-3 grid gap-2 md:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.href}>
            <Link href={step.href} className={`lift flex h-full items-start gap-3 rounded-xl bg-raised p-3 ${step.done ? "opacity-70" : ""}`}>
              <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${step.done ? "bg-up text-canvas" : "bg-card"}`}>
                {step.done ? <Check className="size-4" /> : i + 1}
              </span>
              <span>
                <span className="block font-semibold">
                  {step.title}
                  {step.done && <span className="sr-only"> (done)</span>}
                </span>
                <span className="block text-[13px] text-muted">{step.note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
