"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { useSettings, writeSettings } from "@/lib/settings";

export const HOME_CARDS: { id: string; label: string }[] = [
  { id: "today", label: "Today in three lines" },
  { id: "mood", label: "Market mood" },
  { id: "shortcuts", label: "Shortcuts" },
  { id: "market", label: "Market table" },
  { id: "pulse", label: "New pairs" },
  { id: "whales", label: "Whale trades" },
  { id: "ideas", label: "Trade ideas" },
  { id: "money", label: "Where the money sits" },
  { id: "sectors", label: "Sectors moving" },
  { id: "news", label: "News" },
  { id: "majors", label: "The big coins this week" },
  { id: "traders", label: "Hot traders" },
  { id: "smart", label: "Top wallets are buying" },
];

/** One Home card. It disappears when the reader has switched it off in "Choose cards". */
export function HomeSlot({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  const { hiddenHome } = useSettings();
  if (hiddenHome.includes(id)) return null;
  return <div className={className}>{children}</div>;
}

/** The button and sheet that let the reader pick which cards Home shows. Saved on this device. */
export function HomeCustomize() {
  const { hiddenHome } = useSettings();
  const [open, setOpen] = useState(false);
  const toggle = (id: string) => writeSettings({ hiddenHome: hiddenHome.includes(id) ? hiddenHome.filter((x) => x !== id) : [...hiddenHome, id] });
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="press flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-card px-3.5 text-sm font-semibold">
        <SlidersHorizontal aria-hidden="true" className="size-4" />
        Choose cards{hiddenHome.length > 0 ? ` (${HOME_CARDS.length - hiddenHome.filter((id) => HOME_CARDS.some((c) => c.id === id)).length} of ${HOME_CARDS.length})` : ""}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Choose the cards on Home" className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div className="sheet-in max-h-[88dvh] w-full overflow-y-auto rounded-t-[20px] bg-canvas p-4 sm:max-w-[420px] sm:rounded-[20px]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="font-display text-lg font-bold tracking-tight">Cards on Home</p>
              <button type="button" autoFocus aria-label="Close" onClick={() => setOpen(false)} className="press grid size-11 place-items-center rounded-full bg-card">
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <ul className="rounded-card bg-card px-4">
              {HOME_CARDS.map((c) => {
                const on = !hiddenHome.includes(c.id);
                return (
                  <li key={c.id} className="flex min-h-12 items-center justify-between gap-3 border-b border-line last:border-b-0">
                    <span id={`card-${c.id}`} className="font-semibold">{c.label}</span>
                    <button type="button" role="switch" aria-checked={on} aria-labelledby={`card-${c.id}`} onClick={() => toggle(c.id)} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-brand" : "bg-raised"}`}>
                      <i aria-hidden="true" className={`absolute top-1 block size-5 rounded-full bg-white transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => writeSettings({ hiddenHome: [] })} className="press min-h-12 flex-1 rounded-full bg-raised font-semibold">
                Show all
              </button>
              <button type="button" onClick={() => setOpen(false)} className="press min-h-12 flex-1 rounded-full bg-brand font-semibold text-white">
                Done
              </button>
            </div>
            <p className="mt-2 text-sm text-muted">Your wallet card always stays. The choice is saved on this device.</p>
          </div>
        </div>
      )}
    </>
  );
}
