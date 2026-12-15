import { Check as Tick, ChevronDown, X } from "lucide-react";
import { GROUPS, type Check, type CheckStatus, type RiskBand, type Verdict } from "@/lib/checks";

export const BAND_TONE: Record<RiskBand, string> = { Low: "text-up", Moderate: "text-caution", High: "text-down", Severe: "text-down" };
export const STATUS: Record<CheckStatus, { tone: string; word: string }> = {
  ok: { tone: "text-up", word: "Fine" },
  warn: { tone: "text-caution", word: "Look twice" },
  bad: { tone: "text-down", word: "Problem" },
  nodata: { tone: "text-muted", word: "No data" },
};
/** The check result that each answer is marked like: Clear with a tick, Slow down with !, Walk away with a cross. */
export const LEVEL_STATUS: Record<Verdict["level"], CheckStatus> = { clear: "ok", slow: "warn", walk: "bad" };

/**
 * The sign before an answer or a check: a drawn tick or cross, or ! and ? as text, at the size of the
 * text around it. Hidden from screen readers, as the word beside it says the same.
 */
export function Mark({ status, className = "" }: { status: CheckStatus; className?: string }) {
  const icon = `inline-block size-[0.95em] shrink-0 align-[-0.12em] ${className}`;
  if (status === "ok") return <Tick aria-hidden="true" strokeWidth={3} className={icon} />;
  if (status === "bad") return <X aria-hidden="true" strokeWidth={3} className={icon} />;
  return <span aria-hidden="true" className={className}>{status === "warn" ? "!" : "?"}</span>;
}

/** The four bands of the score, as shares of the track. They match the limits in lib/checks. */
const BANDS: { band: RiskBand; width: number; fill: string }[] = [
  { band: "Low", width: 12, fill: "bg-up" },
  { band: "Moderate", width: 23, fill: "bg-caution" },
  { band: "High", width: 30, fill: "bg-down/70" },
  { band: "Severe", width: 35, fill: "bg-down" },
];

/** Risk score from 0 to 100 on a track split into its four bands. */
export function RiskMeter({ verdict, small = false }: { verdict: Verdict; small?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className={small ? "text-sm text-muted" : "text-sm font-medium text-muted"}>Risk score</p>
        <p className="whitespace-nowrap">
          <span className={`font-display font-bold tracking-tight ${small ? "text-lg" : "text-[28px] leading-none"} ${BAND_TONE[verdict.band]}`}>{verdict.score}</span>
          <span className="text-sm text-muted"> of 100, </span>
          <span className={`text-sm font-semibold ${BAND_TONE[verdict.band]}`}>{verdict.band.toLowerCase()}</span>
        </p>
      </div>
      <div role="meter" aria-label="Risk score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={verdict.score} aria-valuetext={`${verdict.score} of 100, ${verdict.band}`} className="relative mt-2">
        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          {BANDS.map((b) => (
            <i key={b.band} className={`block h-full ${b.fill} ${b.band === verdict.band ? "" : "opacity-30"}`} style={{ width: `${b.width}%` }} />
          ))}
        </div>
        <i aria-hidden="true" className="pop-in absolute top-1/2 block size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-card bg-text" style={{ left: `${Math.min(98, Math.max(2, verdict.score))}%` }} />
      </div>
      {!small && (
        <div aria-hidden="true" className="mt-1.5 flex text-[11px] text-muted">
          {BANDS.map((b) => (
            <span key={b.band} style={{ width: `${b.width}%` }} className={b.band === verdict.band ? `font-semibold ${BAND_TONE[b.band]}` : ""}>
              {b.band}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const points = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/** How many checks landed in each result. */
export function CheckTally({ checks }: { checks: Check[] }) {
  const count = (s: CheckStatus) => checks.filter((c) => c.status === s).length;
  return (
    <ul className="flex flex-wrap gap-2 text-[13px]">
      {(["bad", "warn", "ok", "nodata"] as const).map((s) => (
        <li key={s} className="flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1">
          <Mark status={s} className={`font-bold ${STATUS[s].tone}`} />
          <span className="font-semibold">{count(s)}</span>
          <span className="text-muted">{s === "bad" && count(s) !== 1 ? "problems" : STATUS[s].word.toLowerCase()}</span>
        </li>
      ))}
    </ul>
  );
}

/** Every check, grouped by the question it answers. Each one opens to show why it matters and how it is judged. */
export function CheckList({ checks }: { checks: Check[] }) {
  return (
    <div className="flex flex-col gap-4">
      {GROUPS.map((group) => {
        const rows = checks.filter((c) => c.group === group.id);
        if (rows.length === 0) return null;
        const added = rows.reduce((sum, c) => sum + c.points, 0);
        return (
          <section key={group.id} aria-labelledby={`cg-${group.id}`}>
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-1.5">
              <h3 id={`cg-${group.id}`} className="font-semibold">{group.title}</h3>
              <p className={`shrink-0 text-[13px] ${added > 0 ? "font-semibold text-caution" : "text-muted"}`}>{added > 0 ? `+${points(added)} risk points` : "No risk points"}</p>
            </div>
            <p className="pt-1 text-[13px] text-muted">{group.note}</p>
            <ul>
              {rows.map((c) => (
                <li key={c.id} className="border-b border-line last:border-b-0">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-start gap-3 py-3 [&::-webkit-details-marker]:hidden">
                      <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full bg-raised font-bold ${STATUS[c.status].tone}`}><Mark status={c.status} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-2 font-semibold">
                          <span>{c.title}</span>
                          <span className={`text-[13px] font-medium whitespace-nowrap ${STATUS[c.status].tone}`}>{STATUS[c.status].word}</span>
                        </span>
                        <span className="block text-[15px] text-muted">{c.text}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 pt-0.5 text-[13px] text-muted">
                        {c.points > 0 && <span className={`font-semibold ${STATUS[c.status].tone}`}>+{points(c.points)}</span>}
                        <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
                      </span>
                    </summary>
                    <dl className="mb-3 ml-10 space-y-2 rounded-xl bg-raised p-3 text-sm">
                      <div>
                        <dt className="font-semibold">Why it matters</dt>
                        <dd className="text-muted">{c.why}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold">How it is judged</dt>
                        <dd className="text-muted">{c.rule}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold">What you can do</dt>
                        <dd className="text-muted">{c.tip}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold">In the risk score</dt>
                        <dd className="text-muted">
                          {c.status === "nodata"
                            ? `Left out, because there is no data. It could add up to ${c.weight} points.`
                            : `Added ${points(c.points)} of the ${c.weight} points it can add.`}
                        </dd>
                      </div>
                    </dl>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** How the score is worked out, in four sentences. */
export function ScoreNote() {
  return (
    <details className="group rounded-xl bg-raised px-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        How the risk score is worked out
        <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <p className="pb-3 text-sm text-muted">
        Every check can add a set number of points. A problem adds all of them, a look twice adds half, fine adds none. Checks with no data are left out and the total is scaled to 100. Two or more problems
        always make it High. A failed sell test, a freeze power, pools under $10K or a fall of 90% or more in a day each set a higher minimum on their own. Under 12 is Low, under 35 Moderate, under 65 High, and 65 or more is Severe. The score describes what was
        found. It cannot see what the data does not show.
      </p>
    </details>
  );
}
