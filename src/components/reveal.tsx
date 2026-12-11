"use client";

import { Children, useState } from "react";

/** Shows the first rows of a long list and a More button for the rest, so one list cannot make a page lopsided. */
export function Reveal({ children, first = 10, step = 10, className = "" }: { children: React.ReactNode; first?: number; step?: number; className?: string }) {
  const rows = Children.toArray(children);
  const [shown, setShown] = useState(first);
  return (
    <>
      <ul className={className}>{rows.slice(0, shown)}</ul>
      {rows.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + step)} className="flex min-h-12 w-full items-center justify-center border-t border-line font-semibold text-brand-text">
          More ({rows.length - shown} left)
        </button>
      )}
    </>
  );
}
