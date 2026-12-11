"use client";

import { useEffect, useRef, useState } from "react";
import { usdCompact } from "@/lib/format";

const FORMAT = {
  int: (v: number) => Math.round(v).toLocaleString("en-US"),
  usd: (v: number) => usdCompact(v),
  pct: (v: number) => `${Math.round(v)}%`,
} as const;

/** A number that counts up to its value the first time it is seen. The final value is in the page from the start. */
export function CountUp({ value, format = "int" }: { value: number; format?: keyof typeof FORMAT }) {
  const [shown, setShown] = useState(value);
  const node = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = node.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || value === 0) return;
    let frame = 0;
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 700);
        setShown(value * (1 - Math.pow(1 - t, 3)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);
  return (
    <span ref={node} className="tabular-nums">
      {FORMAT[format](shown)}
    </span>
  );
}
