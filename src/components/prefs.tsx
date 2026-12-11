"use client";

import { Bell, Contrast, Layers, Lock, Rows3, Volume2, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useSettings, writeSettings, type Settings } from "@/lib/settings";
import { ModeSwitch } from "./mode";

type Flag = "dense" | "safeColors" | "lockOnHide" | "sound";
const SWITCHES: { key: Flag; title: string; text: string; icon: LucideIcon }[] = [
  { key: "dense", title: "Compact rows", text: "Tighter tables and lists, to fit more on one screen.", icon: Rows3 },
  { key: "safeColors", title: "Blue and orange instead of green and red", text: "Easier to read if red and green look alike to you. Arrows and signs stay.", icon: Contrast },
  { key: "lockOnHide", title: "Lock when the tab is hidden", text: "Saved wallets lock the moment you switch tab or the screen turns off.", icon: Lock },
  { key: "sound", title: "Sound for new pairs", text: "A short tone, and a buzz on phones, when Pulse gets a new token.", icon: Volume2 },
];

/** Switches that take effect the moment they are tapped. Each one is saved on this device. */
export function Prefs() {
  const settings = useSettings();
  const [notify, setNotify] = useState<string | null>(null);

  async function allowNotices() {
    if (!("Notification" in window)) return setNotify("This browser cannot show notifications.");
    const answer = await Notification.requestPermission();
    setNotify(answer === "granted" ? "Allowed. Alerts will also show as a notification while Zolvy is open in a tab." : "Not allowed. Alerts still show inside Zolvy.");
  }

  return (
    <section id="prefs" aria-labelledby="prefs-title" className="rounded-card bg-card p-5">
      <h2 id="prefs-title" className="font-semibold">Display and safety</h2>
      <ul className="mt-1">
        <li className="flex flex-wrap items-center gap-3 border-b border-line py-2.5">
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-raised">
            <Layers className="size-[18px] text-muted" />
          </span>
          <span className="min-w-[180px] flex-1">
            <span className="block font-semibold">View</span>
            <span className="block text-sm text-muted">Simple is a short menu and short pages, built around checking a token. Full adds live boards, trader tools and every detail.</span>
          </span>
          <ModeSwitch className="w-[168px] shrink-0" />
        </li>
        {SWITCHES.map((s) => {
          const on = settings[s.key];
          return (
            <li key={s.key} className="flex items-center gap-3 border-b border-line py-2.5">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-raised">
                <s.icon className="size-[18px] text-muted" />
              </span>
              <span className="min-w-0 flex-1">
                <span id={`pref-${s.key}`} className="block font-semibold">{s.title}</span>
                <span className="block text-sm text-muted">{s.text}</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-labelledby={`pref-${s.key}`}
                onClick={() => writeSettings({ [s.key]: !on } as Partial<Settings>)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-brand" : "bg-raised"}`}
              >
                <i aria-hidden="true" className={`absolute top-1 block size-5 rounded-full bg-white transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </li>
          );
        })}
        <li className="flex items-center gap-3 py-2.5">
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-raised">
            <Bell className="size-[18px] text-muted" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Notifications for alerts</span>
            <span className="block text-sm text-muted">{notify ?? "Alerts show inside Zolvy. Allow notifications to also see them when the tab is in the background."}</span>
          </span>
          <button type="button" onClick={allowNotices} className="press min-h-10 shrink-0 rounded-full bg-raised px-4 text-sm font-semibold">
            Allow
          </button>
        </li>
      </ul>
    </section>
  );
}
