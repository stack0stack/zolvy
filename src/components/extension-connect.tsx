"use client";

import { useEffect, useState } from "react";

type Seen = { version: string | null; server: string | null; error: string | null };

/**
 * Shown on the Extension page once Zolvy Check is added in this browser. The extension marks the page
 * with its version and the Zolvy address it asks; one tap points it at this site instead, which is how
 * it follows Zolvy to a new address.
 */
export function ExtensionConnect() {
  const [seen, setSeen] = useState<Seen>({ version: null, server: null, error: null });
  const [origin, setOrigin] = useState<string | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    const read = () => setSeen({ version: html.dataset.zolvyCheck ?? null, server: html.dataset.zolvyCheckServer ?? null, error: html.dataset.zolvyCheckError ?? null });
    setOrigin(window.location.origin);
    read();
    const watcher = new MutationObserver(read);
    watcher.observe(html, { attributes: true, attributeFilter: ["data-zolvy-check", "data-zolvy-check-server", "data-zolvy-check-error"] });
    return () => watcher.disconnect();
  }, []);

  if (!seen.version) return null;
  const here = seen.server === origin;
  return (
    <div className="mt-3 rounded-[12px] bg-raised px-4 py-3 text-sm" aria-live="polite">
      <p className="font-semibold">Zolvy Check {seen.version} is added in this browser.</p>
      {here ? (
        <p className="text-muted">Its answers come from this site.</p>
      ) : (
        <>
          <p className="text-muted">Its answers come from {seen.server ?? "another address"}. Point it at this site instead?</p>
          <button type="button" data-zolvy-connect className="press mt-2 flex min-h-11 items-center rounded-full bg-brand px-4 font-semibold text-white">
            Use this site for answers
          </button>
          {seen.error ? <p className="mt-1 text-caution">{seen.error}</p> : null}
        </>
      )}
    </div>
  );
}
