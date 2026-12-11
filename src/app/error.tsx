"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Shown in place of a page that failed to render. The menu and search stay, so nobody is stranded.
 * It retries once on its own, because most failures here are one slow answer from the data provider.
 */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const [tried, setTried] = useState(false);
  useEffect(() => {
    console.error(error);
    const timer = setTimeout(() => {
      setTried(true);
      retry();
    }, 2500);
    return () => clearTimeout(timer);
  }, [error, retry]);
  const digest = typeof error === "object" && error !== null && "digest" in error ? String((error as { digest?: unknown }).digest ?? "") : "";

  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-4 pt-10 pb-10 lg:px-6">
      <section role="alert" className="rounded-card bg-card p-6">
        <TriangleAlert aria-hidden="true" className="size-8 text-caution" />
        <h1 className="mt-3 font-display text-xl font-bold tracking-tight">This page did not load</h1>
        <p className="mt-2 text-muted">
          Something failed while the page was being put together, most often a slow answer from the market data provider. {tried ? "It was tried again and still failed." : "Trying again in a moment."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => retry()} className="press flex min-h-12 items-center gap-2 rounded-full bg-brand px-6 font-semibold text-white">
            {!tried && <span className="spinner" aria-hidden="true" />}
            {tried && <RotateCw aria-hidden="true" className="size-4" />}
            Try again
          </button>
          <Link href="/" className="press flex min-h-12 items-center rounded-full bg-raised px-6 font-semibold">
            Go to Home
          </Link>
        </div>
        {digest && <p className="mt-4 text-[12px] text-muted">Reference for a bug report: {digest}</p>}
      </section>
    </main>
  );
}
