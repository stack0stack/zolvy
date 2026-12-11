"use client";

import { CandlestickSeries, createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { ChartFailed } from "./use-load";
import { dayOf, SIZE_NAME, useHistory } from "./use-history";
import { PoweredBy } from "@/components/powered-by";

/** All is every candle CoinGecko keeps for the coin; the rest are candle sizes. */
const FRAMES = ["All", "30m", "1h", "4h", "1d"] as const;
type Frame = (typeof FRAMES)[number];
/** Sizes CoinGecko only serves for a short stretch, with that stretch. */
const FIXED: Partial<Record<Frame, string>> = { "30m": "the last day", "4h": "the last 30 days" };

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** The line under the chart: what stretch of time it shows and whether there is more to load. */
function spanText(frame: Frame, h: { candles: { time: number }[]; size: string; done: boolean; older: string }): string {
  const from = dayOf(h.candles[0].time);
  const size = SIZE_NAME[h.size] ?? h.size;
  if (frame === "All") return `Every price CoinGecko has for this coin, from ${from} to now, in ${size} candles.`;
  const fixed = FIXED[frame];
  if (fixed) return `${size} candles for ${fixed}, the most CoinGecko keeps at this size. All shows the whole record.`;
  if (h.done) return `${size} candles from ${from} to now, back to the start of CoinGecko's ${size.toLowerCase()} record.`;
  if (h.older === "failed") return `${size} candles from ${from} to now. Older candles did not load; drag the chart to the right to try again.`;
  return `${size} candles from ${from} to now. Drag the chart to the right to see older ones.`;
}

/** Candle chart for a spot coin, from CoinGecko's OHLC data. Opens on the coin's whole record. */
export function CoinChart({ id }: { id: string }) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const [frame, setFrame] = useState<Frame>("All");
  const base = `/api/coin-candles?id=${id}&frame=${frame === "All" ? "all" : frame}`;
  // How far back CoinGecko's hourly and daily record goes differs by coin, so paging stops at the first empty page.
  const history = useHistory(base, frame === "1h" || frame === "1d" ? base : null, null);
  const { candles, status: state, again, watch, touch, place } = history;

  useEffect(() => {
    if (!box.current) return;
    const c = createChart(box.current, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: cssVar("--muted"), fontFamily: "inherit", attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: cssVar("--line") } },
      rightPriceScale: { borderVisible: false },
      // A small least gap between candles lets All show a whole life of candles on a phone.
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, minBarSpacing: 0.05 },
      // Up and down swipes and the mouse wheel scroll the page. Drag sideways to pan, pinch or drag the time axis to zoom.
      handleScroll: { vertTouchDrag: false, mouseWheel: false },
      handleScale: { mouseWheel: false },
    });
    const up = cssVar("--up");
    const down = cssVar("--down");
    series.current = c.addSeries(CandlestickSeries, { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false });
    chart.current = c;
    watch(c);
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
    };
  }, [watch]);

  useEffect(() => {
    const c = chart.current;
    const s = series.current;
    if (!c || !s || candles.length === 0) return;
    const last = candles[candles.length - 1].close;
    const precision = last >= 1 ? 2 : Math.min(12, Math.ceil(-Math.log10(last)) + 3);
    s.applyOptions({ priceFormat: { type: "price", precision, minMove: 1 / 10 ** precision } });
    place(c, () => s.setData(candles.map((k) => ({ time: k.time as UTCTimestamp, open: k.open, high: k.high, low: k.low, close: k.close }))));
  }, [candles, place]);

  return (
    <section id="chart" aria-label="Price chart" className="rounded-card bg-card p-4">
      <div role="group" aria-label="Candle size" className="fade-right-phone flex w-full min-w-0 gap-1.5 overflow-x-auto sm:w-auto">
        {FRAMES.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={f === frame}
            onClick={() => setFrame(f)}
            className={`press min-h-10 min-w-12 shrink-0 rounded-full px-3 text-sm font-semibold transition-colors ${f === frame ? "bg-text text-canvas" : "bg-raised text-muted"}`}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="relative mt-3 h-[320px] lg:h-[440px]">
        <div ref={box} onPointerDown={touch} className={`absolute inset-0 ${state === "ready" ? "" : "invisible"}`} />
        {history.older === "loading" && (
          <p role="status" className="absolute top-2 left-2 flex items-center gap-2 rounded-full bg-raised px-3 py-1 text-[13px] text-muted">
            <span aria-hidden="true" className="spinner" />
            Loading older candles
          </p>
        )}
        {state === "loading" && <div aria-label="Loading chart" className="skeleton absolute inset-0 rounded-2xl" />}
        {state === "empty" && <p className="absolute inset-0 grid place-items-center text-muted">No price history for this range.</p>}
        {state === "error" && <ChartFailed retry={again} />}
      </div>
      {state === "ready" && <p className="mt-2 text-[13px]">{spanText(frame, history)}</p>}
      <p className="mt-1 text-[13px] text-muted">Price in US dollars. <PoweredBy /></p>
    </section>
  );
}
