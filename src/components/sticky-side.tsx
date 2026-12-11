"use client";

import { useEffect, useRef } from "react";

/**
 * A column that keeps the page company. Shorter than the screen, it stays under the top bar.
 * Taller than the screen, it scrolls with the page until its last line and then stays, so the
 * space beside a longer column is never left blank while the reader scrolls on.
 */
export function StickySide({ children, className = "", top = 124, from = "lg" }: { children: React.ReactNode; className?: string; top?: number; from?: "lg" | "xl" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      el.style.top = `${Math.min(top, window.innerHeight - el.offsetHeight - 16)}px`;
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(el);
    window.addEventListener("resize", place);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [top]);
  return (
    <div ref={ref} className={`${from === "xl" ? "xl:sticky" : "lg:sticky"} ${className}`}>
      {children}
    </div>
  );
}
