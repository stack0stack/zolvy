"use client";

import { useCallback, useSyncExternalStore } from "react";

type Cache = { raw: string | null; list: unknown[] };
const caches = new Map<string, Cache>();
const listeners = new Set<() => void>();
const EMPTY: never[] = [];

function read<T>(key: string): T[] {
  const raw = localStorage.getItem(key);
  const cached = caches.get(key);
  if (cached && cached.raw === raw) return cached.list as T[];
  let list: T[] = [];
  try {
    list = raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    list = [];
  }
  caches.set(key, { raw, list });
  return list;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

const never = () => () => {};

/**
 * False on the server and while the page wakes up, true after. Anything kept on the device can only
 * be read once this is true, so until then a list shows a skeleton instead of its empty state.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}

/**
 * A small list kept in this browser's localStorage, shared by every component that uses the same key.
 * `ready` is false until the list has been read, so "nothing here yet" is never shown to a reader who has items.
 */
export function useStoredList<T>(key: string, limit = 50) {
  const list = useSyncExternalStore(subscribe, () => read<T>(key), () => EMPTY as T[]);
  const ready = useHydrated();
  const save = useCallback(
    (next: T[]) => {
      localStorage.setItem(key, JSON.stringify(next.slice(0, limit)));
      listeners.forEach((fn) => fn());
    },
    [key, limit],
  );
  const update = useCallback((change: (current: T[]) => T[]) => save(change(read<T>(key))), [key, save]);
  return { list, update, ready };
}

/** One short text kept in localStorage (a chosen money, say), shared by every component that reads the same key. Null until read. */
export function useStoredText(key: string): [string | null, (value: string) => void] {
  const value = useSyncExternalStore(subscribe, () => localStorage.getItem(key), () => null);
  const set = useCallback(
    (next: string) => {
      localStorage.setItem(key, next);
      listeners.forEach((fn) => fn());
    },
    [key],
  );
  return [value, set];
}

/** This site's address (https://...), empty on the server and while the page wakes up, so both render the same first. */
export function useOrigin(): string {
  return useSyncExternalStore(never, () => window.location.origin, () => "");
}
