"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";

/*
 * A move to another page can take a second when its data is not cached yet. Until the new page
 * (or its skeleton) is on screen the old page stays where it is, so without a sign a tap or an
 * Enter looks ignored. This draws a thin Brand bar along the top of the screen while a move is
 * under way. A move made from code runs inside a React transition, which stays pending until the
 * new page has been put on screen, so the bar ends exactly then.
 */

let moving = 0;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
function bump(delta: number) {
  moving = Math.max(0, moving + delta);
  listeners.forEach((fn) => fn());
}

/** Moves to another page from code (search, a form) and shows the bar until it is on screen. */
export function useNavigate(): (href: string) => void {
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => {
    if (!pending) return;
    bump(1);
    // Runs when the move ends, or when the part that started it is replaced by the new page.
    return () => bump(-1);
  }, [pending]);
  return useCallback((href: string) => start(() => router.push(href)), [router]);
}

export function NavProgress() {
  const busy = useSyncExternalStore(subscribe, () => moving > 0, () => false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!busy) return;
    // Fast moves never show the bar, so it does not flicker on every tap.
    const timer = setTimeout(() => setShown(true), 150);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [busy]);
  if (!busy || !shown) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden">
      <span aria-hidden="true" className="nav-progress view-progress block h-full w-1/3 rounded-full bg-brand" />
      <span className="sr-only">Opening the page</span>
    </div>
  );
}
