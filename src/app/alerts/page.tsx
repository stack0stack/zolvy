import { Bell, Clock, Radar, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertsList } from "@/components/alerts";
import { direction, percent, usd } from "@/lib/format";
import { getPulse } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = { title: "Price and pool alerts", description: "Set a price to rise to, a price to fall to, or a pool level on any Solana token. Zolvy tells you when it is reached, while the app is open." };

const HOW = [
  { icon: Bell, title: "Three kinds", text: "A price rising to a level, a price falling to a level, and the money in a token's pools falling below a level." },
  { icon: Radar, title: "Your watchlist is re-checked", text: "Every 10 minutes the checks run again on the tokens you watch. You are told when a result changes, for example from Clear to Slow down." },
  { icon: Clock, title: "Only while Zolvy is open", text: "Alerts are checked every 30 seconds by this tab. Close the app and they wait. They are saved on this device." },
  { icon: ShieldAlert, title: "An alert is not an order", text: "Nothing is bought or sold for you. To trade at a price without watching, use a limit order in the Swap form." },
];

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Alerts</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">Pick a level on any token and get told when it is reached. Set one from a token page with the Alert button.</p>
      <AlertsList />
      <section aria-labelledby="how-title" className="mt-4 rounded-card bg-card p-5">
        <h2 id="how-title" className="font-semibold">How alerts work here</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {HOW.map((h, i) => (
            <li key={h.title} className="anim-in flex gap-3 rounded-xl bg-raised p-3" style={{ "--i": i } as React.CSSProperties}>
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-card">
                <h.icon className="size-[18px] text-brand-text" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{h.title}</span>
                <span className="block text-sm text-muted">{h.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="pick-title" className="mt-4 rounded-card bg-card px-5 py-4">
        <h2 id="pick-title" className="font-semibold">Tokens people are trading now</h2>
        <p className="text-sm text-muted">Open one and tap Alert to set a level on it.</p>
        <Suspense fallback={<div className="skeleton mt-3 h-40 w-full" aria-label="Loading tokens" />}>
          <Trending />
        </Suspense>
      </section>
      <p className="mt-3 text-sm text-muted"><PoweredBy /></p>
    </main>
  );
}

const TONE = { up: "text-up", down: "text-down", flat: "text-muted" } as const;

async function Trending() {
  const rows = await getPulse("trending").catch(() => null);
  if (!rows) return <DidNotLoad className="py-3">This list did not load.</DidNotLoad>;
  return (
    <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {rows.slice(0, 8).map((r, i) => (
        <li key={r.address} className="anim-in" style={{ "--i": i } as React.CSSProperties}>
          <Link href={`/t/${r.address}`} className="press lift flex min-h-14 items-center gap-2.5 rounded-xl bg-raised px-3">
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-card text-[13px] font-semibold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.image ? <img src={r.image} alt="" width={32} height={32} loading="lazy" className="size-8 object-cover" /> : r.symbol.slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{r.symbol}</span>
              <span className="block truncate text-[12px] text-muted">{usd(r.price)}</span>
            </span>
            <span className={`shrink-0 text-[13px] whitespace-nowrap ${TONE[direction(r.h24)]}`}>{percent(r.h24)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

