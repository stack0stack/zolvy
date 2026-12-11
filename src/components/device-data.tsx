"use client";

import { Copy, Download, History, Star, Trash2, Upload, Users, Eye, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { isAddress } from "@/lib/address";
import { readSettings, writeSettings } from "@/lib/settings";
import { useStoredList } from "@/lib/store";

type Row = { key: string; label: string; note: string; icon: LucideIcon; limit: number; backup?: string };
const ROWS: Row[] = [
  { key: "zolvy.watchlist.v1", label: "Watchlist", note: "tokens you are watching", icon: Star, limit: 50, backup: "watchlist" },
  { key: "zolvy.follows.v1", label: "Traders followed", note: "wallets in Copy trade", icon: Users, limit: 10, backup: "following" },
  { key: "zolvy.copies.v1", label: "Copied trades", note: "your record of copies", icon: Copy, limit: 40, backup: "copies" },
  { key: "zolvy.recent.v1", label: "Recently viewed", note: "tokens you opened", icon: Eye, limit: 10 },
  { key: "zolvy.risk.v1", label: "Risk score history", note: "scores remembered per token", icon: History, limit: 80 },
];

/** Everything Zolvy keeps in this browser, with a count, a way to clear each list, a backup and a restore. No key or phrase is ever part of it. */
export function DeviceData() {
  const [note, setNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  function backup() {
    const lists = Object.fromEntries(ROWS.filter((r) => r.backup).map((r) => [r.backup as string, JSON.parse(localStorage.getItem(r.key) ?? "[]") as unknown[]]));
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), settings: readSettings(), ...lists }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "zolvy-backup.json";
    link.click();
    URL.revokeObjectURL(url);
    setNote({ tone: "ok", text: "Backup saved to your downloads." });
  }

  async function restore(picked: File | undefined) {
    if (!picked) return;
    try {
      const data = JSON.parse(await picked.text()) as Record<string, unknown>;
      let lists = 0;
      for (const row of ROWS) {
        const list = row.backup ? data[row.backup] : undefined;
        if (!Array.isArray(list)) continue;
        // Only entries that carry a real Solana address are taken, so a wrong file cannot fill the lists with junk.
        const clean = list.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null && (isAddress((item as { address?: unknown }).address as string) || isAddress((item as { token?: unknown }).token as string)));
        localStorage.setItem(row.key, JSON.stringify(clean.slice(0, row.limit)));
        lists += 1;
      }
      if (data.settings && typeof data.settings === "object") writeSettings(data.settings as Parameters<typeof writeSettings>[0]);
      if (lists === 0 && !data.settings) throw new Error("empty");
      window.dispatchEvent(new StorageEvent("storage"));
      setNote({ tone: "ok", text: "Backup restored. Your lists and settings are back." });
    } catch {
      setNote({ tone: "bad", text: "That file is not a Zolvy backup. Nothing was changed." });
    }
    if (file.current) file.current.value = "";
  }

  return (
    <section id="data" aria-labelledby="data-title" className="rounded-card bg-card p-5">
      <h2 id="data-title" className="font-semibold">Your data on this device</h2>
      <p className="mt-1 text-sm text-muted">Zolvy has no accounts. These lists live in this browser only, so clearing the browser clears them.</p>
      <ul className="mt-2">
        {ROWS.map((row) => (
          <DataRow key={row.key} row={row} />
        ))}
      </ul>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={backup} className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-raised px-3 font-semibold">
          <Download aria-hidden="true" className="size-4" />
          Back up
        </button>
        <button type="button" onClick={() => file.current?.click()} className="press flex min-h-12 items-center justify-center gap-2 rounded-full bg-raised px-3 font-semibold">
          <Upload aria-hidden="true" className="size-4" />
          Restore
        </button>
        <input ref={file} type="file" accept="application/json,.json" aria-label="Choose a Zolvy backup file" className="hidden" onChange={(e) => restore(e.target.files?.[0])} />
      </div>
      {note && <p role="status" className={`mt-2 text-sm ${note.tone === "bad" ? "text-down" : "text-up"}`}>{note.text}</p>}
      <p className="mt-2 text-sm text-muted">The backup holds your lists and settings. It never contains a private key or a recovery phrase.</p>
    </section>
  );
}

function DataRow({ row }: { row: Row }) {
  const { list, update } = useStoredList<unknown>(row.key, row.limit);
  const [asking, setAsking] = useState(false);
  return (
    <li className="flex min-h-12 items-center gap-3 border-b border-line py-1.5 last:border-b-0">
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-raised">
        <row.icon className="size-4 text-muted" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">
          {row.label} <span className="ml-1 rounded-full bg-raised px-2 py-0.5 text-[12px]">{list.length}</span>
        </span>
        <span className="block truncate text-[12px] text-muted">{row.note}</span>
      </span>
      {asking ? (
        <span className="flex shrink-0 gap-1.5">
          <button
            type="button"
            onClick={() => {
              update(() => []);
              setAsking(false);
            }}
            className="press min-h-9 rounded-full bg-down px-3 text-sm font-semibold text-white"
          >
            Clear {list.length}
          </button>
          <button type="button" onClick={() => setAsking(false)} className="press min-h-9 rounded-full bg-raised px-3 text-sm font-semibold">
            Keep
          </button>
        </span>
      ) : (
        <button type="button" disabled={list.length === 0} onClick={() => setAsking(true)} aria-label={`Clear ${row.label.toLowerCase()}`} className="press grid size-9 shrink-0 place-items-center rounded-full bg-raised disabled:opacity-40">
          <Trash2 aria-hidden="true" className="size-4" />
        </button>
      )}
    </li>
  );
}
