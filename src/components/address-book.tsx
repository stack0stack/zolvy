"use client";

import { BookUser, TriangleAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { isAddress } from "@/lib/address";
import { shortAddress } from "@/lib/format";
import { useStoredList } from "@/lib/store";
import { getJson } from "@/lib/get-json";

type Saved = { address: string; name: string };
type Kind = "wallet" | "new" | "mint" | "token-account" | "program" | "other" | "unknown";
const BOOK = "zolvy.book.v1";

const WARN: Partial<Record<Kind, string>> = {
  mint: "This address is a token, not a wallet. Anything sent to it is lost.",
  program: "This address is a program, not a wallet. Anything sent to it is lost.",
  "token-account": "This is a token account, not a wallet address. Ask the receiver for their main wallet address.",
  other: "This address belongs to a program. It may not be able to move what you send it.",
};

/**
 * Saved receivers for the send form, kept on this device, plus a check of what the typed address
 * really is: a wallet, a brand new address, or something money should never be sent to.
 */
export function AddressBook({ value, own, onPick, onKind }: { value: string; own: string; onPick: (address: string) => void; onKind: (blocked: boolean) => void }) {
  const { list, update } = useStoredList<Saved>(BOOK, 40);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const [checked, setChecked] = useState<{ address: string; kind: Kind } | null>(null);
  const address = value.trim();
  const valid = isAddress(address) && address !== own;
  const known = list.find((s) => s.address === address);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    getJson(`/api/address-kind?address=${address}`)
      .then((json: { kind: Kind }) => {
        if (cancelled) return;
        setChecked({ address, kind: json.kind });
        onKind(json.kind === "mint" || json.kind === "program" || json.kind === "token-account");
      })
      .catch(() => {
        if (!cancelled) setChecked({ address, kind: "unknown" });
      });
    return () => {
      cancelled = true;
    };
  }, [address, valid, onKind]);

  const kind = valid && checked?.address === address ? checked.kind : null;
  return (
    <div className="text-sm">
      {list.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <BookUser aria-hidden="true" className="size-4 text-muted" />
          {list.map((s) => (
            <span key={s.address} className="inline-flex items-center rounded-full bg-raised">
              <button type="button" onClick={() => onPick(s.address)} title={shortAddress(s.address)} className="press min-h-9 rounded-full px-3 font-semibold">
                {s.name}
              </button>
              {editing && (
                <button type="button" aria-label={`Remove ${s.name} from saved addresses`} onClick={() => update((current) => current.filter((x) => x.address !== s.address))} className="press grid size-8 place-items-center rounded-full">
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </span>
          ))}
          <button type="button" onClick={() => setEditing((v) => !v)} className="min-h-9 px-1 text-[13px] font-semibold text-brand-text">
            {editing ? "Done" : "Edit"}
          </button>
        </div>
      )}
      {kind && WARN[kind] && (
        <p role="alert" className="mt-2 flex gap-2 rounded-xl bg-raised p-3 text-down">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {WARN[kind]}
        </p>
      )}
      {kind === "new" && <p className="mt-2 text-muted">This address has never been used. That is normal for a new wallet, but check every character.</p>}
      {known && <p className="mt-2 text-muted">Saved as <span className="font-semibold text-text">{known.name}</span>.</p>}
      {valid && !known && (kind === "wallet" || kind === "new" || kind === "unknown") && (
        <div className="mt-2 flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} aria-label="Name for this address" placeholder="Name to save it under" className="min-h-10 min-w-0 flex-1 rounded-[14px] border border-line bg-canvas px-3 text-base outline-none focus-visible:border-brand-text" />
          <button
            type="button"
            disabled={!name.trim()}
            onClick={() => {
              update((current) => [{ address, name: name.trim() }, ...current.filter((x) => x.address !== address)]);
              setName("");
            }}
            className="press min-h-10 shrink-0 rounded-full bg-raised px-4 font-semibold disabled:opacity-50"
          >
            Save address
          </button>
        </div>
      )}
    </div>
  );
}
