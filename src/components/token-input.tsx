"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isAddress } from "@/lib/address";
import { shortAddress, usd, usdCompact } from "@/lib/format";
import { keyOf } from "@/lib/match";
import type { Suggestion } from "@/lib/markets";
import { useSuggestions } from "./suggest";
import { useFitPlaceholder } from "./fit-placeholder";
import { PoweredBy } from "@/components/powered-by";

export type Picked = Suggestion | { kind: "address"; address: string };
type Kind = "token" | "coin";

type Props = {
  id: string;
  label: string;
  /** One hint, or several from longest to shortest: the longest that fits the box is shown. */
  placeholder?: string | readonly string[];
  /** What to list, in the order the groups should appear */
  kinds?: Kind[];
  onPick: (picked: Picked) => void;
  /** Pulls an address out of the text. The default accepts a bare address only. */
  extract?: (text: string) => string | null;
  value?: string;
  onValue?: (text: string) => void;
  labelClass?: string;
  /** Word for what an address leads to, as in "Check this address" */
  addressVerb?: string;
};

const HEAD: Record<Kind, { typed: string; idle: string }> = {
  token: { typed: "Solana tokens", idle: "Trading most on Solana now" },
  coin: { typed: "Coins", idle: "Most searched coins" },
};

/** A text box that lists matching tokens and coins from the first letter. Arrow keys move, Enter picks, Escape closes. */
export function TokenInput({ id, label, placeholder = "Type a name or paste an address", kinds = ["token", "coin"], onPick, extract, value, onValue, labelClass = "text-sm font-medium", addressVerb = "Use" }: Props) {
  const [own, setOwn] = useState("");
  const text = value ?? own;
  const setText = (next: string) => (onValue ? onValue(next) : setOwn(next));
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const hint = useFitPlaceholder(box, typeof placeholder === "string" ? [placeholder] : placeholder);
  const query = text.trim().toLowerCase().slice(0, 40);
  const address = extract ? extract(text) : isAddress(text.trim()) ? text.trim() : null;
  const found = useSuggestions(address ? "" : text, open && !address);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const waiting = !address && found.waiting;
  const failed = !address && found.failed;
  const rows: Suggestion[] = address ? [] : kinds.flatMap((kind) => found.rows.filter((r) => r.kind === kind).slice(0, kind === "coin" ? 8 : 10));
  const count = rows.length + (address ? 1 : 0);
  const active = Math.min(index, Math.max(0, count - 1));

  function pick(picked: Picked) {
    onPick(picked);
    setText("");
    setOpen(false);
    setIndex(0);
  }

  return (
    <div ref={wrap} className="relative">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative mt-1.5">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted" />
        <input
          ref={box}
          id={id}
          value={text}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && count > 0 ? `${id}-opt-${active}` : undefined}
          placeholder={hint}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value.slice(0, 200));
            setIndex(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setIndex(Math.min(active + 1, count - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIndex(Math.max(active - 1, 0));
            } else if (e.key === "Escape") {
              setOpen(false);
            } else if (e.key === "Enter" && open && count > 0) {
              e.preventDefault();
              if (address) pick({ kind: "address", address });
              else pick(rows[active]);
            }
          }}
          className="min-h-12 w-full rounded-[14px] border border-line bg-canvas pr-4 pl-10 text-base outline-none focus-visible:border-brand-text"
        />
      </div>

      {open && (
        <div id={`${id}-list`} role="listbox" aria-label={`${label}: matches`} className="pop-in absolute inset-x-0 top-full z-30 mt-1.5 max-h-[min(56vh,420px)] overflow-y-auto overscroll-contain rounded-card border border-line bg-card p-1.5 shadow-xl">
          {address && (
            <button id={`${id}-opt-0`} type="button" role="option" aria-selected="true" onClick={() => pick({ kind: "address", address })} className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-raised px-2.5 text-left">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-card text-[12px] font-semibold">#</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{addressVerb} this address</span>
                <span className="block truncate font-mono text-[12px] text-muted">{shortAddress(address)}</span>
              </span>
            </button>
          )}
          {!address && waiting && rows.length === 0 && (
            <div aria-label="Searching" className="space-y-2 p-2">
              <div className="skeleton h-10 w-full" />
              <div className="skeleton h-10 w-full" />
              <div className="skeleton h-10 w-2/3" />
            </div>
          )}
          {failed && rows.length === 0 && <p role="alert" className="p-3 text-sm">Search did not answer. Keep typing to try again.</p>}
          {!address && !waiting && !failed && rows.length === 0 && (
            <p className="p-3 text-sm text-muted">Nothing matches &quot;{text.trim()}&quot;. Try another spelling, or paste the token address.</p>
          )}
          {rows.map((s, i) => {
            const first = i === 0 || rows[i - 1].kind !== s.kind;
            return (
              <div key={keyOf(s)}>
                {first && <p className="px-2.5 pt-2 pb-1 text-[12px] font-medium text-muted">{query ? HEAD[s.kind].typed : HEAD[s.kind].idle}</p>}
                <button
                  id={`${id}-opt-${i}`}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setIndex(i)}
                  onClick={() => pick(s)}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 text-left ${i === active ? "bg-raised" : ""}`}
                >
                  <Logo image={s.image} letter={s.symbol.slice(0, 1)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{s.symbol}</span>
                    <span className="block truncate text-[12px] text-muted">{s.kind === "token" ? `${s.name}, ${shortAddress(s.address)}` : s.name}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    {s.kind === "token" ? (
                      <>
                        <span className="block font-semibold">{usd(s.price)}</span>
                        <span className="block text-[12px] text-muted">Pool {usdCompact(s.liquidity)}</span>
                      </>
                    ) : (
                      <>
                        {s.price != null && <span className="block font-semibold">{usd(s.price)}</span>}
                        <span className="block text-[12px] text-muted">{s.rank ? `Rank ${s.rank}` : "Coin"}</span>
                      </>
                    )}
                  </span>
                </button>
              </div>
            );
          })}
          {rows.length > 0 && (
            <p className="flex items-center gap-2 px-2.5 pt-2 pb-1 text-[12px] text-muted">
              {waiting && <span className="spinner" aria-hidden="true" />}
              <PoweredBy />
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** A small round logo that falls back to the first letter when there is no picture or it fails to load. */
export function Logo({ image, letter, size = 32 }: { image: string | null; letter: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-[12px] font-semibold">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && !failed ? <img src={image} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} className="size-full object-cover" /> : letter}
    </span>
  );
}
