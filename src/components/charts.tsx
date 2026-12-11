import { usdCompact } from "@/lib/format";

/** Small charts drawn as plain SVG, so they arrive with the page and need no script. */

const TONE = { up: "var(--up)", down: "var(--down)", flat: "var(--muted)" } as const;
type Tone = keyof typeof TONE;

/** A line of prices with a soft fill under it. The line draws itself in. */
export function Sparkline({ points, tone, width = 132, height = 40, label, fluid = false }: { points: number[]; tone?: Tone; width?: number; height?: number; label: string; fluid?: boolean }) {
  if (points.length < 2) return <span className="text-[12px] text-muted">No chart data</span>;
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const step = width / (points.length - 1);
  const xy = points.map((p, i) => `${(i * step).toFixed(1)},${(height - 3 - ((p - min) / span) * (height - 6)).toFixed(1)}`);
  const color = TONE[tone ?? (points[points.length - 1] > points[0] ? "up" : points[points.length - 1] < points[0] ? "down" : "flat")];
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${width} ${height}`} width={fluid ? "100%" : width} height={height} preserveAspectRatio={fluid ? "none" : undefined} className={fluid ? "block" : "shrink-0 overflow-visible"}>
      <polygon points={`0,${height} ${xy.join(" ")} ${width},${height}`} fill={color} opacity="0.14" className="fade-late" />
      <polyline points={xy.join(" ")} pathLength={1} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="draw" />
    </svg>
  );
}

/** Upright columns, for counts per hour or per day. The tallest is marked. */
export function Columns({ values, labels, height = 72, label, tone = "var(--brand-text)" }: { values: number[]; labels: string[]; height?: number; label: string; tone?: string }) {
  const peak = Math.max(1, ...values);
  const top = values.indexOf(Math.max(...values));
  return (
    <div role="img" aria-label={label}>
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {values.map((v, i) => (
          <i
            key={i}
            title={`${labels[i]}: ${v}`}
            className="grow-y block min-w-0 flex-1 rounded-t-[3px]"
            style={{ height: `${Math.max(v > 0 ? 6 : 2, (v / peak) * 100)}%`, background: v === 0 ? "var(--raised)" : tone, opacity: v === 0 ? 1 : i === top ? 1 : 0.55, "--i": i } as React.CSSProperties}
          />
        ))}
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{labels[0]}</span>
        <span>{labels[Math.floor(labels.length / 2)]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
    </div>
  );
}

/** Two stacked columns per slot: one side above the line, the other below. For buys against sells over time. */
export function UpDownColumns({ slots, height = 96, label }: { slots: { label: string; up: number; down: number }[]; height?: number; label: string }) {
  const peak = Math.max(1, ...slots.map((s) => Math.max(s.up, s.down)));
  const half = height / 2;
  return (
    <div role="img" aria-label={label}>
      <div className="relative flex items-stretch gap-[3px]" style={{ height }}>
        <i aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-line" />
        {slots.map((s, i) => (
          <div key={i} title={`${s.label}: bought ${usdCompact(s.up)}, sold ${usdCompact(s.down)}`} className="flex min-w-0 flex-1 flex-col">
            <div className="flex flex-1 items-end">
              <i className="grow-y block w-full rounded-t-[3px] bg-up" style={{ height: s.up > 0 ? `${Math.max(4, (s.up / peak) * half)}px` : 0, "--i": i } as React.CSSProperties} />
            </div>
            <div className="flex flex-1 items-start">
              <i className="grow-y block w-full rounded-b-[3px] bg-down" style={{ height: s.down > 0 ? `${Math.max(4, (s.down / peak) * half)}px` : 0, transformOrigin: "top", "--i": i } as React.CSSProperties} />
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{slots[0]?.label}</span>
        <span>{slots[Math.floor(slots.length / 2)]?.label}</span>
        <span>{slots[slots.length - 1]?.label}</span>
      </div>
    </div>
  );
}

const SHARE_FILLS = ["var(--brand)", "var(--up)", "var(--caution)", "var(--down)", "var(--muted)"];

/** One bar cut into shares, with a legend. For "what part of the whole is this". */
export function ShareBar({ parts, label }: { parts: { name: string; pct: number }[]; label: string }) {
  return (
    <div>
      <div role="img" aria-label={label} className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {parts.map((p, i) => (
          <i key={p.name} className="grow-x block h-full" style={{ width: `${p.pct}%`, background: SHARE_FILLS[i % SHARE_FILLS.length] }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        {parts.map((p, i) => (
          <li key={p.name} className="flex items-center gap-1.5">
            <i aria-hidden="true" className="block size-2.5 rounded-sm" style={{ background: SHARE_FILLS[i % SHARE_FILLS.length] }} />
            <span className="font-semibold">{p.name}</span>
            <span className="text-muted">{p.pct.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A bar that grows right for a gain and left for a loss, sized against the biggest in its list. */
export function SignedBar({ value, peak }: { value: number; peak: number }) {
  const share = Math.min(100, (Math.abs(value) / Math.max(1e-9, peak)) * 100);
  return (
    <span aria-hidden="true" className="relative block h-1.5 w-full rounded-full bg-raised">
      <i className="absolute inset-y-0 left-1/2 w-px bg-line" />
      <i
        className={`grow-x absolute inset-y-0 rounded-full ${value >= 0 ? "bg-up" : "bg-down"}`}
        style={value >= 0 ? { left: "50%", width: `${share / 2}%` } : { right: "50%", width: `${share / 2}%`, transformOrigin: "right" }}
      />
    </span>
  );
}

/** A ring that fills to a share of 100, with the number in the middle. */
export function Ring({ value, label, tone = "var(--brand-text)", size = 76 }: { value: number; label: string; tone?: string; size?: number }) {
  const shown = Math.min(100, Math.max(0, value));
  return (
    <svg role="img" aria-label={`${label}: ${Math.round(shown)} of 100`} viewBox="0 0 36 36" width={size} height={size} className="shrink-0">
      <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--raised)" strokeWidth="3.2" />
      <circle
        cx="18" cy="18" r="15.9155" fill="none" stroke={tone} strokeWidth="3.2" strokeLinecap="round" pathLength={100}
        strokeDasharray="100" strokeDashoffset={100 - shown} transform="rotate(-90 18 18)" className="ring"
      />
      <text x="18" y="21.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">{Math.round(shown)}</text>
    </svg>
  );
}
