"use client";

import { useCallback, useEffect, useState } from "react";
import { getJson, LoadError } from "@/lib/get-json";

/** How long to wait before asking again after the first, second, third and every later failure. */
export const BACKOFF = [4_000, 8_000, 15_000, 30_000];

/** While `failed` is true, calls `retry` by itself after 4, 8, 15 and then every 30 seconds. `count` is the failures in a row. */
export function useRetryWhileFailed(failed: boolean, count: number, retry: () => void) {
  useEffect(() => {
    if (!failed || count < 1) return;
    const timer = setTimeout(retry, BACKOFF[Math.min(count, BACKOFF.length) - 1]);
    return () => clearTimeout(timer);
  }, [failed, count, retry]);
}

/** What a chart shows when its data did not come: it says it is trying again by itself, and lets the reader ask now. */
export function ChartFailed({ retry }: { retry: () => void }) {
  return (
    <div role="status" className="absolute inset-0 grid place-items-center p-4 text-center">
      <div>
        <p className="flex items-center justify-center gap-2">
          <span aria-hidden="true" className="spinner" />
          The chart did not load. Trying again by itself.
        </p>
        <button type="button" onClick={retry} className="press mt-3 min-h-11 rounded-full bg-raised px-5 font-semibold">
          Try now
        </button>
      </div>
    </div>
  );
}

type State<T> = { url: string; data: T | null; failed: number; final: boolean; message: string };

/**
 * Reads one URL of this app's API and keeps at it.
 *
 * - While nothing has arrived, `loading` is true.
 * - When a read fails, what was on screen stays there and the read is tried again by itself,
 *   a little later each time. `failed` counts the failures in a row.
 * - With `every`, a successful read is repeated after that many milliseconds.
 * - `final` is true when the server said the request itself is wrong, so asking again cannot help.
 * - `retry` asks again now.
 */
export function useLoad<T>(url: string | null, every = 0): { data: T | null; failed: number; final: boolean; message: string; loading: boolean; retry: () => void } {
  const [state, setState] = useState<State<T> | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    const load = () =>
      getJson<T>(url)
        .then((data) => {
          if (cancelled) return;
          failures = 0;
          setState({ url, data, failed: 0, final: false, message: "" });
          if (every > 0) timer = setTimeout(load, every);
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          failures++;
          const count = failures;
          const final = error instanceof LoadError && error.final;
          const message = error instanceof LoadError ? error.message : "It did not load.";
          setState((prev) => ({ url, data: prev && prev.url === url ? prev.data : null, failed: count, final, message }));
          // A request the server calls wrong will not come right by asking again.
          if (final) return;
          timer = setTimeout(load, BACKOFF[Math.min(count, BACKOFF.length) - 1]);
        });
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url, every, nonce]);
  const current = state && state.url === url ? state : null;
  const retry = useCallback(() => setNonce((n) => n + 1), []);
  return { data: current?.data ?? null, failed: current?.failed ?? 0, final: current?.final ?? false, message: current?.message ?? "", loading: Boolean(url) && !current, retry };
}

/** One line for a part that has not arrived yet: it says the app is still trying, and lets the reader ask now. */
export function StillTrying({ children, retry, className = "" }: { children: React.ReactNode; retry: () => void; className?: string }) {
  return (
    <p role="status" className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm ${className}`}>
      <span aria-hidden="true" className="spinner shrink-0" />
      <span>{children} Still trying.</span>
      <button type="button" onClick={retry} className="press min-h-9 rounded-full bg-raised px-3 text-sm font-semibold">
        Try now
      </button>
    </p>
  );
}
