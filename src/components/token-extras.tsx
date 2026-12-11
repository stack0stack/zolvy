"use client";

import { ImageDown, Keyboard, NotebookPen } from "lucide-react";
import { useEffect, useState } from "react";
import { shareCard, type ShareCard } from "@/lib/share-card";
import { useStoredList } from "@/lib/store";

type Note = { address: string; text: string; at: string };
const NOTES = "zolvy.notes.v1";

/** A private note for one token, kept in this browser. Nobody else sees it and it is part of no backup unless the reader makes one. */
export function TokenNotes({ address, symbol }: { address: string; symbol: string }) {
  const { list, update } = useStoredList<Note>(NOTES, 120);
  const saved = list.find((n) => n.address === address);
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? saved?.text ?? "";
  const dirty = draft !== null && draft !== (saved?.text ?? "");

  function save() {
    const clean = text.trim().slice(0, 600);
    update((current) => (clean ? [{ address, text: clean, at: new Date().toISOString() }, ...current.filter((n) => n.address !== address)] : current.filter((n) => n.address !== address)));
    setDraft(null);
  }

  return (
    <section id="notes" aria-labelledby="notes-title" className="rounded-card bg-card p-5">
      <h2 id="notes-title" className="flex items-center gap-2 font-semibold">
        <NotebookPen aria-hidden="true" className="size-[18px] text-muted" />
        Your note on {symbol}
      </h2>
      <label htmlFor="token-note" className="sr-only">
        Note
      </label>
      <textarea
        id="token-note"
        value={text}
        maxLength={600}
        rows={3}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Why you are watching it, the price you want, who told you about it."
        className="mt-2 w-full resize-y rounded-[14px] border border-line bg-canvas p-3 text-base outline-none focus-visible:border-brand-text"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted">{saved && !dirty ? `Saved on this device ${saved.at.slice(0, 10)}.` : "Kept on this device only."}</p>
        <button type="button" disabled={!dirty} onClick={save} className="press min-h-10 rounded-full bg-brand px-5 text-sm font-semibold text-white disabled:opacity-50">
          {saved && !text.trim() ? "Delete note" : "Save note"}
        </button>
      </div>
    </section>
  );
}

/** Turns the check result into a picture to share, or saves it where sharing files is not possible. */
export function ShareCheck({ card }: { card: ShareCard }) {
  const [note, setNote] = useState<string | null>(null);
  async function share() {
    setNote(null);
    try {
      const how = await shareCard(card);
      setNote(how === "saved" ? "Picture saved." : null);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setNote("Could not make the picture.");
    }
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={share} className="press flex min-h-10 items-center gap-1.5 rounded-full bg-raised px-3.5 text-sm font-semibold">
        <ImageDown aria-hidden="true" className="size-4" />
        Share result
      </button>
      {note && <span role="status" className="text-[13px] text-muted">{note}</span>}
    </span>
  );
}

const KEYS: { key: string; what: string; run: () => void }[] = [
  { key: "b", what: "Buy", run: () => press("[data-key=buy]", "#swap") },
  { key: "s", what: "Sell", run: () => press("[data-key=sell]", "#swap") },
  { key: "w", what: "Watch", run: () => press("[data-key=watch]") },
  { key: "c", what: "Checks", run: () => document.getElementById("checks")?.scrollIntoView() },
  { key: "t", what: "Trades", run: () => document.getElementById("trades")?.scrollIntoView() },
];
function press(selector: string, scrollTo?: string) {
  if (scrollTo) document.querySelector(scrollTo)?.scrollIntoView({ block: "center" });
  document.querySelector<HTMLElement>(selector)?.click();
}

/** Single keys for the token page, for people at a keyboard. They do nothing while a text box has the cursor. */
export function TokenKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target;
      if (el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      const hit = KEYS.find((k) => k.key === e.key.toLowerCase());
      if (!hit) return;
      e.preventDefault();
      hit.run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <p className="hidden items-center gap-2 text-[13px] text-muted lg:flex">
      <Keyboard aria-hidden="true" className="size-4" />
      {KEYS.map((k) => (
        <span key={k.key} className="flex items-center gap-1">
          <kbd className="rounded-md bg-card px-1.5 py-0.5 font-sans font-semibold uppercase">{k.key}</kbd>
          {k.what}
        </span>
      ))}
    </p>
  );
}
