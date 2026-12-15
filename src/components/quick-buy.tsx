"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set; the lightning marks a quick buy across the app)
import { X, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import type { Verdict } from "@/lib/checks";
import type { TokenDetail } from "@/lib/onchain";
import { RiskMeter } from "./risk";
import { SwapPanel } from "./swap-panel";
import { StillTrying, useLoad } from "./use-load";

type Target = { address: string; symbol: string };
type Info = { token: TokenDetail; verdict: Verdict; solPrice: number | null };
const TONE: Record<Verdict["level"], string> = { clear: "text-up", slow: "text-caution", walk: "text-down" };

// One sheet for the whole app. The lists refresh on their own, so a sheet owned by a row would close when that row leaves the list.
let target: Target | null = null;
const listeners = new Set<() => void>();
function show(next: Target | null) {
  target = next;
  listeners.forEach((notify) => notify());
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/** A Buy button that opens the swap in a sheet, so the list behind it stays where it was. It says Buy on every screen. */
export function QuickBuy({ address, symbol }: Target) {
  return (
    <button type="button" aria-label={`Buy ${symbol}`} onClick={() => show({ address, symbol })} className="press inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full bg-raised px-2.5 text-[13px] font-semibold sm:px-3">
      <Zap aria-hidden="true" className="size-3.5 text-caution max-[359px]:hidden" />
      Buy
    </button>
  );
}

/** Mounted once in the layout, outside every list and every animated box. */
export function QuickBuySheet() {
  const current = useSyncExternalStore(subscribe, () => target, () => null);
  if (!current) return null;
  return <Sheet key={current.address} address={current.address} symbol={current.symbol} />;
}

function Sheet({ address, symbol }: Target) {
  const load = useLoad<Info>(`/api/token?address=${address}`);
  const info = load.data;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && show(null);
    window.addEventListener("keydown", onKey);
    // the page behind must not scroll while the sheet is up
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = before;
    };
  }, [address]);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Buy or sell ${symbol}`} className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={() => show(null)}>
      <div className="sheet-in max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[20px] bg-canvas p-4 pb-[max(16px,env(safe-area-inset-bottom))] sm:max-w-[440px] sm:rounded-[20px]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold tracking-tight">{symbol}</p>
            {info && (
              <p className="text-sm">
                Check result: <span className={`font-semibold ${TONE[info.verdict.level]}`}>{info.verdict.label}</span>
              </p>
            )}
          </div>
          <button type="button" autoFocus aria-label="Close" onClick={() => show(null)} className="press grid size-11 shrink-0 place-items-center rounded-full bg-card">
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        {info && (
          <div className="mb-3 rounded-xl bg-card p-3">
            <RiskMeter verdict={info.verdict} small />
            <p className="mt-2 text-sm text-muted">{info.verdict.summary}</p>
          </div>
        )}
        {!info && !load.final && <div className="skeleton h-72 w-full rounded-[14px]" aria-label="Loading token" />}
        {!info && !load.final && load.failed >= 2 && <StillTrying retry={load.retry} className="mt-3 rounded-card bg-card p-4">The token is slow to arrive.</StillTrying>}
        {!info && load.final && <p role="alert" className="rounded-card bg-card p-4">CoinGecko has no token at this address, so there is nothing to buy or sell here.</p>}
        {info && <SwapPanel token={{ address: info.token.address, symbol: info.token.symbol, decimals: info.token.decimals }} solPrice={info.solPrice} price={info.token.price} />}
        <Link href={`/t/${address}`} onClick={() => show(null)} className="mt-3 flex min-h-11 items-center justify-center font-semibold text-brand-text">
          Open the full token page
        </Link>
      </div>
    </div>
  );
}
