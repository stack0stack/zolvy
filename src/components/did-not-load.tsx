"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

/** Seconds to wait before each try the page makes by itself. */
const WAITS = [4, 10, 25];

/**
 * Stands in for a part of a page that the server could not put together. Instead of telling the
 * reader to reload, it asks the server again by itself three times, a little longer apart each
 * time, and after that leaves a button. When a try works the server sends the real part and this
 * goes away.
 */
export function DidNotLoad({ children, className = "", id }: { children: React.ReactNode; className?: string; id?: string }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const [pending, start] = useTransition();
  useEffect(() => {
    if (tries >= WAITS.length) return;
    const timer = setTimeout(() => {
      setTries((n) => n + 1);
      start(() => router.refresh());
    }, WAITS[tries] * 1000);
    return () => clearTimeout(timer);
  }, [tries, router]);
  const done = tries >= WAITS.length && !pending;
  return (
    <p id={id} role="status" className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      {!done && <span aria-hidden="true" className="spinner shrink-0" />}
      <span>
        {children} {done ? "It is still not loading." : "Trying again by itself."}
      </span>
      {done && (
        <button type="button" onClick={() => start(() => router.refresh())} className="press min-h-9 rounded-full bg-raised px-3 text-sm font-semibold">
          Try again
        </button>
      )}
    </p>
  );
}
