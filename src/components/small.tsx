"use client";

import { Share2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { shareCard, type ShareCard } from "@/lib/share-card";
import { useStoredList } from "@/lib/store";

/**
 * An on/off switch. The drawn track is 48 by 28, and the button around it is 44 tall so a thumb can hit it.
 * Name it with aria-labelledby (the row's title) or aria-label.
 */
export function Switch({ on, onChange, ...name }: { on: boolean; onChange: (next: boolean) => void } & Pick<React.AriaAttributes, "aria-label" | "aria-labelledby">) {
  return (
    <button type="button" role="switch" aria-checked={on} {...name} onClick={() => onChange(!on)} className="press grid h-11 w-14 shrink-0 place-items-center rounded-full">
      <span aria-hidden="true" className={`relative block h-7 w-12 rounded-full transition-colors ${on ? "bg-brand" : "bg-raised"}`}>
        <i className={`absolute top-1 left-0 block size-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
      </span>
    </button>
  );
}

/** Copies a value and says so for a moment. */
export function CopyText({ value, label, className = "" }: { value: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value).catch(() => undefined);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className={`press min-h-9 rounded-full bg-raised px-3 text-sm font-semibold ${className}`}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

/** Opens the phone's share sheet, or copies the link where there is none. */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = window.location.href.split("?")[0].split("#")[0];
        if (navigator.share) {
          await navigator.share({ title, url }).catch(() => undefined);
          return;
        }
        await navigator.clipboard.writeText(url).catch(() => undefined);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="press min-h-11 shrink-0 rounded-full bg-raised px-4 font-semibold whitespace-nowrap"
    >
      {copied ? "Link copied" : "Share"}
    </button>
  );
}

export type Recent = { address: string; symbol: string; image: string | null };
const RECENT = "zolvy.recent.v1";

/** Remembers that this token was opened, for the "Recently viewed" row on Home. */
export function RecentTracker({ token }: { token: Recent }) {
  const { update } = useStoredList<Recent>(RECENT, 10);
  const { address, symbol, image } = token;
  useEffect(() => {
    update((current) => [{ address, symbol, image }, ...current.filter((t) => t.address !== address)]);
  }, [address, symbol, image, update]);
  return null;
}

export function RecentTokens() {
  const { list } = useStoredList<Recent>(RECENT, 10);
  if (list.length === 0) return null;
  return (
    <section id="recent" aria-labelledby="recent-title">
      <h2 id="recent-title" className="mb-2 font-semibold">Recently viewed</h2>
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {list.map((t) => (
          <li key={t.address} className="shrink-0">
            <Link href={`/t/${t.address}`} className="press flex min-h-11 items-center gap-2 rounded-full bg-card pr-4 pl-1.5 font-semibold">
              <span aria-hidden="true" className="grid size-8 place-items-center overflow-hidden rounded-full bg-raised text-[13px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {t.image ? <img src={t.image} alt="" width={32} height={32} className="size-8 object-cover" /> : t.symbol.slice(0, 1)}
              </span>
              {t.symbol}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Makes a picture of a profit figure and shares it, or saves it where sharing is not possible. */
export function SharePnl({ card, label = "Share PnL" }: { card: ShareCard; label?: string }) {
  const [note, setNote] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={async () => {
          setNote(null);
          try {
            const how = await shareCard(card);
            if (how === "saved") setNote("Picture saved");
          } catch (e) {
            if (e instanceof DOMException && e.name === "AbortError") return;
            setNote("Could not share");
          }
        }}
        className="press flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-raised px-4 font-semibold"
      >
        <Share2 aria-hidden="true" className="size-4" />
        {label}
      </button>
      {note && <span role="status" className="mt-1 text-[12px] text-muted">{note}</span>}
    </span>
  );
}
