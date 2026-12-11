"use client";

import { History } from "lucide-react";
import { useEffect } from "react";
import { useStoredList } from "@/lib/store";
import { Sparkline } from "./charts";

type Seen = { address: string; score: number; at: string; prevScore?: number; prevAt?: string; log?: { score: number; at: string }[] };
const KEY = "zolvy.risk.v1";

function ago(from: string, to: string): string {
  const minutes = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} days ago`;
}

/**
 * Remembers the risk score of each token the reader opens, on this device, and says how it has
 * moved since their last look. A second look within ten minutes counts as the same look.
 */
export function RiskChange({ address, score }: { address: string; score: number }) {
  const { list, update } = useStoredList<Seen>(KEY, 80);
  useEffect(() => {
    update((current) => {
      const old = current.find((x) => x.address === address);
      const now = new Date().toISOString();
      if (old && Date.parse(now) - Date.parse(old.at) < 600_000) return current.map((x) => (x.address === address ? { ...x, score } : x));
      const log = [...(old?.log ?? (old ? [{ score: old.score, at: old.at }] : [])), { score, at: now }].slice(-12);
      return [{ address, score, at: now, prevScore: old?.score, prevAt: old?.at, log }, ...current.filter((x) => x.address !== address)];
    });
  }, [address, score, update]);

  const mine = list.find((x) => x.address === address);
  if (!mine) return null;
  if (mine.prevScore == null || !mine.prevAt) {
    return (
      <p className="flex items-center gap-2 text-[13px] text-muted">
        <History aria-hidden="true" className="size-4 shrink-0" />
        First time you open this token here. The score is saved on this device, so next time you see if it moved.
      </p>
    );
  }
  const moved = score - mine.prevScore;
  const log = mine.log ?? [];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
    <p className="pop-in flex min-w-0 flex-1 items-center gap-2 text-[13px]">
      <History aria-hidden="true" className={`size-4 shrink-0 ${moved > 0 ? "text-down" : moved < 0 ? "text-up" : "text-muted"}`} />
      <span>
        When you last looked, {ago(mine.prevAt, mine.at)}, the risk score was <span className="font-semibold">{mine.prevScore}</span>.{" "}
        {moved === 0 ? "It has not changed." : <span className={`font-semibold ${moved > 0 ? "text-down" : "text-up"}`}>It is {Math.abs(moved)} point{Math.abs(moved) === 1 ? "" : "s"} {moved > 0 ? "higher" : "lower"} now.</span>}
      </span>
    </p>
    {log.length >= 3 && (
      <p className="flex shrink-0 items-center gap-2 text-[12px] text-muted">
        <Sparkline points={log.map((l) => l.score)} tone={moved > 0 ? "down" : moved < 0 ? "up" : "flat"} width={84} height={26} label={`Risk score over your last ${log.length} looks`} />
        {log.length} looks since {log[0].at.slice(0, 10)}
      </p>
    )}
    </div>
  );
}
