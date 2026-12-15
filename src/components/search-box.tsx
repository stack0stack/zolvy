"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useNavigate } from "./nav-progress";
import { useEffect, useRef, useState } from "react";
import { isAddress } from "@/lib/address";
import { shortAddress, usd } from "@/lib/format";
import type { Suggestion } from "@/lib/markets";
import { PAGES } from "./menu";
import { useView } from "./mode";
import { useFitPlaceholder } from "./fit-placeholder";
import { useSuggestions } from "./suggest";
import { PoweredBy } from "@/components/powered-by";

type Item = { key: string; href: string; group: string; symbol: string; name: string; image: string | null; side: string };
const HINTS = ["Search coins, tokens, pages or paste an address", "Search or paste an address", "Search tokens", "Search"] as const;

function toItem(s: Suggestion): Item {
  return s.kind === "coin"
    ? { key: `c:${s.id}`, href: `/c/${s.id}`, group: "Coins", symbol: s.symbol, name: s.name, image: s.image, side: s.rank ? `#${s.rank}` : "" }
    : { key: `t:${s.address}`, href: `/t/${s.address}`, group: "Solana tokens", symbol: s.symbol, name: s.name, image: s.image, side: usd(s.price) };
}

/** Search that lists matches from the first letter. Arrow keys move, Enter opens, Escape closes. */
export function SearchBox() {
  const navigate = useNavigate();
  const router = useRouter();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const hint = useFitPlaceholder(input, HINTS);
  const view = useView();
  const query = text.trim();
  const direct: boolean = isAddress(query);

  // Matches come from a starter list at once and from the full search a moment later.
  const found = useSuggestions(direct ? "" : text, open && !direct);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  // Ctrl+K (or Cmd+K), or "/" when not typing somewhere else, jumps to search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName));
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Solana tokens come first: this is a Solana app. The simple view leaves out coins that live only on another chain
  // (a "BONK" on Base or Ethereum), unless they are among the 100 biggest, and coins already listed as a Solana token.
  const tokens = found.rows.filter((r) => r.kind === "token").slice(0, 7);
  const listed = new Set(tokens.map((t) => (t.kind === "token" ? t.address : "")));
  const coins = found.rows
    .filter((r) => r.kind === "coin")
    .filter((r) => view === "full" || r.kind !== "coin" || (r.solana ? !listed.has(r.solana) : r.solana === undefined || (r.rank != null && r.rank <= 100)))
    .slice(0, 7);
  const needle = query.toLowerCase();
  const pages: Item[] = needle
    ? PAGES.filter((p) => p.label.toLowerCase().includes(needle) || p.note.toLowerCase().includes(needle))
        .slice(0, 4)
        .map((p) => ({ key: `p:${p.href}`, href: p.href, group: "Pages", symbol: p.label, name: p.note, image: null, side: "" }))
    : [];
  const items: Item[] = direct
    ? [
        { key: `a:${query}`, href: `/t/${query}`, group: "Address", symbol: "Open this token", name: shortAddress(query), image: null, side: "" },
        { key: `w:${query}`, href: `/w/${query}`, group: "Address", symbol: "Open this wallet", name: shortAddress(query), image: null, side: "" },
      ]
    : [...pages, ...(query ? [...tokens, ...coins].map(toItem) : [])];
  const failed = !direct && query.length > 0 && found.failed && items.length === 0;
  const loading = !direct && query.length > 0 && found.waiting && items.length === 0;
  const active = Math.min(index, Math.max(0, items.length - 1));
  // The highlighted match is fetched ahead, so Enter opens it at once. A coin that lives on Solana
  // leads on to its token page, and this also learns that step before the reader presses anything.
  const ahead = open && query.length > 0 ? items[active]?.href : undefined;
  useEffect(() => {
    if (!ahead) return;
    const timer = setTimeout(() => router.prefetch(ahead), 250);
    return () => clearTimeout(timer);
  }, [ahead, router]);

  function go(item: Item | undefined) {
    if (!item) return;
    navigate(item.href);
    setText("");
    setOpen(false);
  }

  return (
    <div ref={wrap} className="relative min-w-0 flex-1">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go(items[active]);
        }}
      >
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted" />
        <input
          ref={input}
          value={text}
          role="combobox"
          aria-expanded={open && query.length > 0}
          aria-controls="search-results"
          aria-autocomplete="list"
          aria-activedescendant={items[active] ? `sr-${active}` : undefined}
          aria-label="Search coins, tokens and pages, or paste an address"
          placeholder={hint}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value);
            setIndex(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIndex(Math.min(active + 1, items.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIndex(Math.max(active - 1, 0));
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="min-h-11 w-full rounded-full border border-line bg-card pr-4 pl-10 text-base outline-none focus-visible:border-brand-text lg:pr-16"
        />
        <kbd aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 hidden -translate-y-1/2 rounded-md bg-raised px-1.5 py-0.5 font-sans text-[12px] text-muted lg:block">
          Ctrl K
        </kbd>
      </form>

      {open && query.length > 0 && (
        // On a phone the list spans the screen under the top bar, wider than the box, so names and prices are not cut.
        <div id="search-results" role="listbox" aria-label="Search results" className="pop-in fixed inset-x-3 top-[calc(var(--top-bar)+4px)] z-30 max-h-[calc(100dvh-var(--top-bar)-90px-env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain rounded-card border border-line bg-card p-1.5 shadow-xl sm:absolute sm:inset-x-0 sm:top-full sm:mt-2 sm:max-h-[70vh]">
          {loading && (
            <div aria-label="Searching" className="space-y-2 p-2">
              <div className="skeleton h-9 w-full" />
              <div className="skeleton h-9 w-full" />
              <div className="skeleton h-9 w-2/3" />
            </div>
          )}
          {failed && <p role="alert" className="p-3 text-sm">Search did not answer. Keep typing to try again.</p>}
          {!loading && !failed && items.length === 0 && <p className="p-3 text-sm text-muted">Nothing matches &quot;{query}&quot;. Try a different spelling, or paste the token address.</p>}
          {items.map((item, i) => (
            <div key={item.key}>
              {(i === 0 || items[i - 1].group !== item.group) && <p className="px-2.5 pt-2 pb-1 text-[12px] font-medium text-muted">{item.group}</p>}
              <button
                id={`sr-${i}`}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setIndex(i)}
                onClick={() => go(item)}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left ${i === active ? "bg-raised" : ""}`}
              >
                <Logo image={item.image} letter={item.symbol.slice(0, 1)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{item.symbol}</span>
                  <span className="block truncate text-[12px] text-muted">{item.name}</span>
                </span>
                <span className="shrink-0 text-sm text-muted">{item.side}</span>
              </button>
            </div>
          ))}
          {items.length > 0 && <p className="px-2.5 pt-2 pb-1 text-[12px] text-muted"><PoweredBy /></p>}
        </div>
      )}
    </div>
  );
}

/** A small round logo that falls back to the first letter when there is no picture or it fails to load. */
function Logo({ image, letter }: { image: string | null; letter: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-raised text-[12px] font-semibold">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && !failed ? <img src={image} alt="" width={28} height={28} onError={() => setFailed(true)} className="size-7 object-cover" /> : letter}
    </span>
  );
}
