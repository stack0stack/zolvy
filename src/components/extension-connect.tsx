"use client";

import { useSyncExternalStore } from "react";

const MARKS = ["data-zolvy-check", "data-zolvy-check-server", "data-zolvy-check-error"];

/** The marks Zolvy Check puts on the page, read as one string so React can compare them. */
function subscribe(onChange: () => void) {
  const watcher = new MutationObserver(onChange);
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: MARKS });
  return () => watcher.disconnect();
}
const marks = () => {
  const d = document.documentElement.dataset;
  return [d.zolvyCheck ?? "", d.zolvyCheckServer ?? "", d.zolvyCheckError ?? ""].join("\n");
};
const noMarks = () => "\n\n";
const noop = () => () => {};

/**
 * Shown on the Extension page once Zolvy Check is added in this browser. The extension marks the page
 * with its version and the Zolvy address it asks; one tap points it at this site instead, which is how
 * it follows Zolvy to a new address.
 */
export function ExtensionConnect() {
  const [version, server, error] = useSyncExternalStore(subscribe, marks, noMarks).split("\n");
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");

  if (!version) return null;
  const here = server === origin;
  return (
    <div className="mt-3 rounded-[12px] bg-raised px-4 py-3 text-sm" aria-live="polite">
      <p className="font-semibold">Zolvy Check {version} is added in this browser.</p>
      {here ? (
        <p className="text-muted">Its answers come from this site.</p>
      ) : (
        <>
          <p className="text-muted">Its answers come from {server || "another address"}. Point it at this site instead?</p>
          <button type="button" data-zolvy-connect className="press mt-2 flex min-h-11 items-center rounded-full bg-brand px-4 font-semibold text-white">
            Use this site for answers
          </button>
          {error ? <p className="mt-1 text-caution">{error}</p> : null}
        </>
      )}
    </div>
  );
}
