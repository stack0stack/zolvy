"use client";

import {
  CandlestickSeries, HistogramSeries, LineSeries, createChart, createSeriesMarkers,
  type IChartApi, type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type SeriesMarker, type Time, type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import type { WalletTrade } from "@/lib/traders";
import { useWallet } from "./wallet-provider";
import { getJson } from "@/lib/get-json";
import { ChartFailed } from "./use-load";
import { dayOf, SIZE_NAME, useHistory } from "./use-history";
import { PoweredBy } from "@/components/powered-by";

/** All is the token's whole record; the rest are candle sizes that open on the latest candles and page back. */
const FRAMES = ["All", "1m", "5m", "15m", "1h", "4h", "1d"] as const;
type Frame = (typeof FRAMES)[number];
type Pool = { address: string; name: string; createdAt?: string | null };
const MA = 20;

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const compact = (v: number) => `$${v.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 })}`;

/** The reader's own trades of this token, from the wallets they have added. */
function useMyTrades(token: string): WalletTrade[] {
  const { entries } = useWallet();
  const key = [...new Set(entries.map((e) => e.address))].slice(0, 10).join(",");
  const [state, setState] = useState<{ key: string; trades: WalletTrade[] } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    getJson(`/api/wallet-trades?addresses=${key}`)
      .then((json: { trades: WalletTrade[] }) => {
        if (!cancelled) setState({ key, trades: json.trades.filter((t) => t.token === token) });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [key, token]);
  return state && state.key === key ? state.trades : [];
}

/** The line under the chart: what stretch of time it shows, in what candles, and whether there is more to load. */
function spanText(frame: Frame, h: { candles: { time: number }[]; size: string; source: "pool" | "coin"; done: boolean; older: string }): string {
  const from = dayOf(h.candles[0].time);
  const size = SIZE_NAME[h.size] ?? h.size;
  if (frame === "All") {
    return h.source === "coin"
      ? `Every price CoinGecko has for this token, from ${from} to now, in ${size} candles. It covers all its markets, so it starts before this pool opened.`
      : `Every trade in this pool, from its first on ${from} to now, in ${size} candles.`;
  }
  if (h.done) return `${size} candles from ${from}, the pool's first trade, to now.`;
  if (h.older === "failed") return `${size} candles from ${from} to now. Older candles did not load; drag the chart to the right to try again.`;
  return `${size} candles from ${from} to now. Drag the chart to the right to see older ones, back to the first trade.`;
}

/**
 * Candle chart for a Solana token. The user can pick which pool to read, switch between price and
 * market cap, and switch on the traded volume and a 20 candle average. Their own buys and sells of
 * the token are marked on it, with a line at their average buy price.
 * capFactor is market cap divided by price, so cap = price times capFactor.
 */
export function PriceChart({ pools, token, capFactor }: { pools: Pool[]; token: string; capFactor: number | null }) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeries = useRef<ISeriesApi<"Histogram"> | null>(null);
  const averageSeries = useRef<ISeriesApi<"Line"> | null>(null);
  const marks = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const entryLine = useRef<IPriceLine | null>(null);
  const [frame, setFrame] = useState<Frame>("All");
  const [pool, setPool] = useState(pools[0]?.address ?? "");
  const [asCap, setAsCap] = useState(false);
  const [showVolume, setShowVolume] = useState(true);
  const [showAverage, setShowAverage] = useState(false);
  const mine = useMyTrades(token);
  const factor = asCap && capFactor ? capFactor : 1;
  const opened = Date.parse(pools.find((p) => p.address === pool)?.createdAt ?? "");
  const base = pool ? `/api/ohlcv?pool=${pool}&token=${token}&tf=${frame === "All" ? "all" : frame}` : null;
  const history = useHistory(base, frame === "All" ? null : base, Number.isFinite(opened) ? Math.floor(opened / 1000) : null);
  const { candles, status: state, again, watch, touch, place } = history;
  const hasVolume = history.source === "pool";

  useEffect(() => {
    if (!box.current) return;
    const c = createChart(box.current, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: cssVar("--muted"), fontFamily: "inherit", attributionLogo: false },
      grid: { vertLines: { visible: false }, horzLines: { color: cssVar("--line") } },
      rightPriceScale: { borderVisible: false },
      // A small least gap between candles lets All show a whole life of candles on a phone. The first candle stays at the
      // left edge, which also keeps the first date label whole ("2023", not a cut "23"); dragging to that edge still loads older candles.
      timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, minBarSpacing: 0.05, fixLeftEdge: true },
      // Up and down swipes and the mouse wheel scroll the page. Drag sideways to pan, pinch or drag the time axis to zoom.
      handleScroll: { vertTouchDrag: false, mouseWheel: false },
      handleScale: { mouseWheel: false },
    });
    const up = cssVar("--up");
    const down = cssVar("--down");
    // Volume sits in the bottom fifth on its own scale, behind the candles.
    volumeSeries.current = c.addSeries(HistogramSeries, { priceScaleId: "volume", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
    c.priceScale("volume").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false });
    series.current = c.addSeries(CandlestickSeries, { upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false });
    averageSeries.current = c.addSeries(LineSeries, { color: cssVar("--brand-text"), lineWidth: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
    marks.current = createSeriesMarkers(series.current, []);
    chart.current = c;
    watch(c);
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
      volumeSeries.current = null;
      averageSeries.current = null;
      marks.current = null;
      entryLine.current = null;
    };
  }, [watch]);

  // Draws the candles in price or market cap. The first page is fitted whole; older pages keep the view in place.
  useEffect(() => {
    const c = chart.current;
    const s = series.current;
    if (!c || !s || candles.length === 0) return;
    const last = candles[candles.length - 1].close * factor;
    // The zero line gets no label: for a token that fell close to zero, the live price tag sits on it and would cover
    // it half way, which reads as a smudge on a phone. A label made only of zeros is that line.
    const unlessZero = (text: string) => (/[1-9]/.test(text) ? text : "");
    if (factor !== 1) {
      s.applyOptions({ priceFormat: { type: "custom", minMove: Math.max(last / 1e6, 1e-9), formatter: (p: number) => unlessZero(compact(p)) } });
    } else {
      const precision = last >= 1 ? 2 : Math.min(12, Math.ceil(-Math.log10(last)) + 3);
      s.applyOptions({ priceFormat: { type: "custom", minMove: 1 / 10 ** precision, formatter: (p: number) => unlessZero(p.toFixed(precision)) } });
    }
    place(c, () => s.setData(candles.map((k) => ({ time: k.time as UTCTimestamp, open: k.open * factor, high: k.high * factor, low: k.low * factor, close: k.close * factor }))));
  }, [candles, factor, place]);

  // Volume columns and the moving average follow the candles and their two switches.
  useEffect(() => {
    const up = cssVar("--up");
    const down = cssVar("--down");
    volumeSeries.current?.setData(showVolume && hasVolume ? candles.map((k) => ({ time: k.time as UTCTimestamp, value: k.volume ?? 0, color: `${k.close >= k.open ? up : down}55` })) : []);
    const line: { time: UTCTimestamp; value: number }[] = [];
    if (showAverage) {
      let sum = 0;
      candles.forEach((k, i) => {
        sum += k.close;
        if (i >= MA) sum -= candles[i - MA].close;
        if (i >= MA - 1) line.push({ time: k.time as UTCTimestamp, value: (sum / MA) * factor });
      });
    }
    averageSeries.current?.setData(line);
  }, [candles, showVolume, showAverage, factor, hasVolume]);

  // The reader's own trades: an arrow on the candle each one fell in, and a line at the average price they bought at.
  useEffect(() => {
    if (!series.current || !marks.current) return;
    if (entryLine.current) {
      series.current.removePriceLine(entryLine.current);
      entryLine.current = null;
    }
    if (candles.length === 0 || mine.length === 0) {
      marks.current.setMarkers([]);
      return;
    }
    const first = candles[0].time;
    const up = cssVar("--up");
    const down = cssVar("--down");
    const found: SeriesMarker<Time>[] = [];
    for (const t of mine) {
      const at = Math.floor(Date.parse(t.at) / 1000);
      if (at < first) continue;
      // the last candle that started at or before the trade
      let lo = 0;
      let hi = candles.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (candles[mid].time <= at) lo = mid;
        else hi = mid - 1;
      }
      found.push({ time: candles[lo].time as UTCTimestamp, position: t.side === "buy" ? "belowBar" : "aboveBar", shape: t.side === "buy" ? "arrowUp" : "arrowDown", color: t.side === "buy" ? up : down, text: t.side === "buy" ? "You bought" : "You sold" });
    }
    marks.current.setMarkers(found.sort((a, b) => Number(a.time) - Number(b.time)));
    const buys = mine.filter((t) => t.side === "buy" && t.priceThen && t.usd);
    const spent = buys.reduce((sum, t) => sum + (t.usd ?? 0), 0);
    if (spent > 0) {
      const average = buys.reduce((sum, t) => sum + (t.priceThen ?? 0) * (t.usd ?? 0), 0) / spent;
      entryLine.current = series.current.createPriceLine({ price: average * factor, color: cssVar("--caution"), lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "Your average buy" });
    }
  }, [candles, mine, factor]);

  if (pools.length === 0) return <p className="rounded-card bg-card p-5 text-muted">This token has no trading pool yet, so there is no chart.</p>;
  const chip = (on: boolean) => `press min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold transition-colors ${on ? "bg-brand text-white" : "bg-raised text-muted"}`;

  return (
    <section aria-label="Price chart" className="rounded-card bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Candle size" className="fade-right-phone flex w-full min-w-0 gap-1.5 overflow-x-auto sm:w-auto">
          {FRAMES.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={f === frame}
              onClick={() => setFrame(f)}
              className={`press min-h-11 min-w-11 shrink-0 rounded-full px-3 text-sm font-semibold transition-colors ${f === frame ? "bg-text text-canvas" : "bg-raised text-muted"}`}
            >
              {f}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Also draw" className="flex gap-1.5">
          {hasVolume && (
            <button type="button" aria-pressed={showVolume} onClick={() => setShowVolume((v) => !v)} className={chip(showVolume)}>
              Volume
            </button>
          )}
          <button type="button" aria-pressed={showAverage} onClick={() => setShowAverage((v) => !v)} className={chip(showAverage)}>
            Average of {MA}
          </button>
        </div>
        {capFactor != null && (
          <div role="group" aria-label="Show" className="ml-auto flex rounded-full bg-raised">
            {[false, true].map((cap) => (
              <button
                key={String(cap)}
                type="button"
                aria-pressed={asCap === cap}
                onClick={() => setAsCap(cap)}
                className={`press min-h-11 rounded-full px-4 text-[13px] font-semibold ${asCap === cap ? "bg-card ring-2 ring-raised ring-inset" : "text-muted"}`}
              >
                {cap ? "Market cap" : "Price"}
              </button>
            ))}
          </div>
        )}
        {pools.length > 1 && (
          <label className="flex items-center gap-2 text-[13px] text-muted">
            Pool
            <select
              value={pool}
              onChange={(e) => setPool(e.target.value)}
              className="min-h-11 max-w-[200px] rounded-full bg-raised px-3 text-base font-semibold text-text"
            >
              {pools.map((p) => (
                <option key={p.address} value={p.address}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="relative mt-3 h-[300px] lg:h-[420px]">
        <div ref={box} onPointerDown={touch} className={`absolute inset-0 ${state === "ready" ? "" : "invisible"}`} />
        {history.older === "loading" && (
          <p role="status" className="absolute top-2 left-2 flex items-center gap-2 rounded-full bg-raised px-3 py-1 text-[13px] text-muted">
            <span aria-hidden="true" className="spinner" />
            Loading older candles
          </p>
        )}
        {state === "loading" && <div aria-label="Loading chart" className="skeleton absolute inset-0 rounded-2xl" />}
        {state === "empty" && <p className="absolute inset-0 grid place-items-center text-muted">No trades in this time range yet.</p>}
        {state === "error" && <ChartFailed retry={again} />}
      </div>
      {state === "ready" && <p className="mt-2 text-[13px]">{spanText(frame, history)}</p>}
      <p className="mt-1 text-[13px] text-muted">
        {asCap ? "Market cap" : "Price"} in US dollars. {showAverage ? `The line is the average close of the last ${MA} candles. ` : ""}
        {mine.length > 0 ? `Arrows mark your ${mine.length} ${mine.length === 1 ? "trade" : "trades"} of this token; the dashed line is your average buy price. ` : ""}<PoweredBy />
      </p>
    </section>
  );
}
