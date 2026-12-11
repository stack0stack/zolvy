"use client";

import type { IChartApi } from "lightweight-charts";
import { useCallback, useEffect, useRef, useState } from "react";
import { getJson } from "@/lib/get-json";
import { useRetryWhileFailed } from "./use-load";

export type Bar = { time: number; open: number; high: number; low: number; close: number; volume?: number };
type Page = { candles: Bar[]; size?: string; source?: "pool" | "coin" };
type History = { url: string; candles: Bar[]; size: string; source: "pool" | "coin"; done: boolean };
export type ChartStatus = "loading" | "ready" | "empty" | "error";

const NONE: Bar[] = [];

/** "Dec 30, 2022" for a unix time. */
export const dayOf = (time: number) => new Date(time * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** Words for a candle size as the API names it. */
export const SIZE_NAME: Record<string, string> = {
  "1m": "1 minute", "5m": "5 minute", "15m": "15 minute", "30m": "30 minute", "1h": "1 hour", "4h": "4 hour",
  "12h": "12 hour", "1d": "1 day", "4d": "4 day",
};

/**
 * The candles of one chart. `url` loads the first page. When `older` is set (a url that takes `&before=`), dragging the
 * chart past its oldest candle loads the page before it and puts it in front, until a page comes back empty or a
 * candle at or before `start` (unix seconds) arrives. The chart stays where the reader left it while that happens.
 *
 * Call `watch` once with the chart, put `touch` on the chart's pointerdown, and draw through `place`.
 */
export function useHistory(url: string | null, older: string | null, start: number | null) {
  const [history, setHistory] = useState<History | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [olderState, setOlderState] = useState<"idle" | "loading" | "failed">("idle");
  const [attempt, setAttempt] = useState(0);
  const [fails, setFails] = useState(0);
  const again = useCallback(() => setAttempt((n) => n + 1), []);
  const fit = useRef(true);
  const shift = useRef(0);
  const touched = useRef(false);
  const busy = useRef(false);
  const wantOlder = useRef<() => void>(() => undefined);

  const current = history && history.url === url ? history : null;
  const status: ChartStatus = current ? (current.candles.length ? "ready" : "empty") : failedUrl === url ? "error" : "loading";
  useRetryWhileFailed(status === "error", fails, again);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    getJson(url)
      .then((page: Page) => {
        if (cancelled) return;
        fit.current = true;
        shift.current = 0;
        touched.current = false;
        busy.current = false;
        const first = page.candles[0]?.time;
        setFails(0);
        setFailedUrl(null);
        setOlderState("idle");
        setHistory({ url, candles: page.candles, size: page.size ?? "", source: page.source ?? "pool", done: !older || first == null || (start != null && first <= start) });
      })
      .catch(() => {
        if (cancelled) return;
        setFailedUrl(url);
        setFails((n) => n + 1);
      });
    return () => {
      cancelled = true;
    };
  }, [url, older, start, attempt]);

  // Rebuilt on every render so it reads the latest candles. The chart calls it through the ref.
  useEffect(() => {
    wantOlder.current = () => {
      const h = current;
      if (!h || h.done || !older || busy.current || !touched.current) return;
      const first = h.candles[0]?.time;
      if (first == null) return;
      busy.current = true;
      setOlderState("loading");
      getJson(`${older}&before=${first - 1}`)
        .then((page: Page) => {
          busy.current = false;
          setOlderState("idle");
          const add = page.candles.filter((k) => k.time < first);
          if (add.length) shift.current = add.length;
          setHistory((v) =>
            v && v.url === h.url && v.candles[0]?.time === first
              ? { ...v, candles: add.length ? [...add, ...v.candles] : v.candles, done: add.length === 0 || (start != null && add[0].time <= start) }
              : v,
          );
        })
        .catch(() => {
          busy.current = false;
          setOlderState("failed");
        });
    };
  });

  /** Asks for older candles whenever fewer than ten candles are left of the visible range. */
  const watch = useCallback((chart: IChartApi) => {
    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range && range.from < 10) wantOlder.current();
    });
  }, []);

  /** Marks that the reader has handled the chart, so a drag past the start loads more, but the first draw does not. */
  const touch = useCallback(() => {
    touched.current = true;
  }, []);

  /** Runs draw (which sets the series data), then fits the first page or keeps the view where it was after older candles. */
  const place = useCallback((chart: IChartApi, draw: () => void) => {
    const scale = chart.timeScale();
    const before = scale.getVisibleLogicalRange();
    draw();
    if (fit.current) {
      scale.fitContent();
      fit.current = false;
    } else if (shift.current && before) {
      scale.setVisibleLogicalRange({ from: before.from + shift.current, to: before.to + shift.current });
    }
    shift.current = 0;
  }, []);

  return { candles: current?.candles ?? NONE, size: current?.size ?? "", source: current?.source ?? "pool", done: current?.done ?? true, status, older: olderState, again, watch, touch, place };
}
