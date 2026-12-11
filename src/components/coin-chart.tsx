"use client";

import { CandlestickSeries, createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { useCallback, useEffect, useRef, useState } from "react";
import { getJson } from "@/lib/get-json";
import { ChartFailed, useRetryWhileFailed } from "./use-load";
import { PoweredBy } from "@/components/powered-by";

const FRAMES = ["30m", "1h", "4h", "1d"] as const;
type Frame = (typeof FRAMES)[number];
const SPAN: Record<Frame, string> = { "30m": "the last day", "1h": "the last 7 days", "4h": "the last 30 days", "1d": "the last 180 days" };
type Candle = { time: number; open: number; high: number; low: number; close: number };
type State = "loading" | "ready" | "empty" | "error";

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Candle chart for a spot coin, from CoinGecko's OHLC data. */
export function CoinChart({ id }: { id: string }) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const [frame, setFrame] = useState<Frame>("1h");
  const [state, setState] = useState<State>("loading");
  const [attempt, setAttempt] = useState(0);
  const [fails, setFails] = useState(0);
  const again = useCallback(() => setAttempt((n) => n + 1), []);
  useRetryWhileFailed(state === "error", fails, again);

  useEffect(() => {
    if (!box.current) return;
    const c = createChart(box.current, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: cssVar("--muted"), fontFamily: "inherit", attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: cssVar("--line") } },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false },
      // Up and down swipes and the mouse wheel scroll the page. Drag sideways to pan, pinch or drag the time axis to zoom.
      handleScroll: { vertTouchDrag: false, mouseWheel: false },
      handleScale: { mouseWheel: false },
    });
    const up = cssVar("--up");
    const down = cssVar("--down");
    series.current = c.addSeries(CandlestickSeries, { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false });
    chart.current = c;
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getJson(`/api/coin-candles?id=${id}&frame=${frame}`)
      .then((json: { candles: Candle[] }) => {
        if (cancelled || !series.current) return;
        setFails(0);
        if (json.candles.length === 0) return setState("empty");
        const last = json.candles[json.candles.length - 1].close;
        const precision = last >= 1 ? 2 : Math.min(12, Math.ceil(-Math.log10(last)) + 3);
        series.current.applyOptions({ priceFormat: { type: "price", precision, minMove: 1 / 10 ** precision } });
        series.current.setData(json.candles.map((k) => ({ ...k, time: k.time as UTCTimestamp })));
        chart.current?.timeScale().fitContent();
        setState("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setState("error");
        setFails((n) => n + 1);
      });
    return () => {
      cancelled = true;
    };
  }, [id, frame, attempt]);

  return (
    <section id="chart" aria-label="Price chart" className="rounded-card bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Candle size" className="flex gap-1.5">
          {FRAMES.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={f === frame}
              onClick={() => {
                setState("loading");
                setFrame(f);
              }}
              className={`press min-h-10 min-w-12 rounded-full px-3 text-sm font-semibold transition-colors ${f === frame ? "bg-text text-canvas" : "bg-raised text-muted"}`}
            >
              {f}
            </button>
          ))}
        </div>
        <p className="text-[13px] text-muted">Showing {SPAN[frame]}</p>
      </div>
      <div className="relative mt-3 h-[320px] lg:h-[440px]">
        <div ref={box} className={`absolute inset-0 ${state === "ready" ? "" : "invisible"}`} />
        {state === "loading" && <div aria-label="Loading chart" className="skeleton absolute inset-0 rounded-2xl" />}
        {state === "empty" && <p className="absolute inset-0 grid place-items-center text-muted">No price history for this range.</p>}
        {state === "error" && <ChartFailed retry={again} />}
      </div>
      <p className="mt-2 text-[13px] text-muted">Price in US dollars. <PoweredBy /></p>
    </section>
  );
}
