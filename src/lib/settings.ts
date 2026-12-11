"use client";

import { useSyncExternalStore } from "react";

export type Settings = {
  /** Minutes a saved wallet stays unlocked after the password is entered */
  lockMinutes: number;
  /** Amount, in US dollars, the buy form starts with */
  buyUsd: number;
  /** The four quick amounts on the buy form, in US dollars */
  buyPresets: number[];
  /** How far the price may move against you before a swap is cancelled, in hundredths of a percent */
  slippageBps: number;
  /** Follow the device, or force light or dark */
  theme: "system" | "light" | "dark";
  /** Show the order flow column beside the chart on wide screens */
  tape: boolean;
  /** Tighter rows in tables and lists */
  dense: boolean;
  /** Blue for up and orange for down, for readers who cannot tell red from green */
  safeColors: boolean;
  /** Lock saved wallets as soon as the tab is hidden or the phone screen turns off */
  lockOnHide: boolean;
  /** A short sound, and a buzz on phones, when a live board gets a new token */
  sound: boolean;
  /** Home cards the reader has switched off, by id */
  hiddenHome: string[];
};

export const DEFAULT_SETTINGS: Settings = { lockMinutes: 30, buyUsd: 20, buyPresets: [5, 20, 50, 100], slippageBps: 100, theme: "system", tape: true, dense: false, safeColors: false, lockOnHide: false, sound: false, hiddenHome: [] };
const MAX_LOCK_MINUTES = 60 * 24 * 30;
const KEY = "zolvy.settings.v1";
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: Settings } = { raw: null, value: DEFAULT_SETTINGS };

function clean(value: Partial<Settings>): Settings {
  const lock = Number(value.lockMinutes);
  const buy = Number(value.buyUsd);
  const presets = Array.isArray(value.buyPresets) ? value.buyPresets.map(Number).filter((n) => Number.isFinite(n) && n > 0 && n <= 100_000).slice(0, 4) : [];
  const slip = Number(value.slippageBps);
  return {
    lockMinutes: Number.isFinite(lock) && lock >= 1 ? Math.min(Math.round(lock), MAX_LOCK_MINUTES) : DEFAULT_SETTINGS.lockMinutes,
    buyUsd: Number.isFinite(buy) && buy > 0 ? Math.min(buy, 100_000) : DEFAULT_SETTINGS.buyUsd,
    buyPresets: presets.length === 4 ? presets : DEFAULT_SETTINGS.buyPresets,
    slippageBps: Number.isFinite(slip) && slip >= 10 && slip <= 5000 ? Math.round(slip) : DEFAULT_SETTINGS.slippageBps,
    theme: value.theme === "light" || value.theme === "dark" ? value.theme : "system",
    tape: value.tape !== false,
    dense: value.dense === true,
    safeColors: value.safeColors === true,
    lockOnHide: value.lockOnHide === true,
    sound: value.sound === true,
    hiddenHome: Array.isArray(value.hiddenHome) ? value.hiddenHome.filter((v): v is string => typeof v === "string").slice(0, 30) : [],
  };
}

export function readSettings(): Settings {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    let value = DEFAULT_SETTINGS;
    try {
      if (raw) value = clean(JSON.parse(raw) as Partial<Settings>);
    } catch {
      value = DEFAULT_SETTINGS;
    }
    cache = { raw, value };
  }
  return cache.value;
}

export function writeSettings(patch: Partial<Settings>) {
  localStorage.setItem(KEY, JSON.stringify(clean({ ...readSettings(), ...patch })));
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, readSettings, () => DEFAULT_SETTINGS);
}

/** "30 minutes", "2 hours", "3 days" */
export function describeMinutes(minutes: number): string {
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (minutes % 1440 === 0) return plural(minutes / 1440, "day");
  if (minutes % 60 === 0) return plural(minutes / 60, "hour");
  return plural(minutes, "minute");
}
