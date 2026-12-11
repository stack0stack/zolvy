"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { TokenSkeleton } from "./page-loading";

/**
 * Sends the reader on to another page while showing that page's skeleton, so a hop between two
 * pages never leaves a blank screen. Used where a coin that lives on Solana leads to its token page.
 */
export function GoTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(href);
  }, [href, router]);
  return (
    <>
      <TokenSkeleton />
      <p role="status" className="sr-only">Opening its token page.</p>
      <noscript>
        <a href={href}>Open its token page</a>
      </noscript>
    </>
  );
}
