import type { Metadata } from "next";
import { Suspense } from "react";
import { WeeklyDigest } from "@/components/digest";
import { shareMeta } from "@/lib/site";

const TITLE = "Weekly wallet digest";
const DESCRIPTION = "Your week on Solana in plain words: what your wallet is worth, what moved it, what you traded and what is worth a look.";

export const metadata: Metadata = { title: TITLE, description: DESCRIPTION, ...shareMeta(TITLE, DESCRIPTION) };

type Props = { searchParams: Promise<{ address?: string | string[] }> };

export default function Page({ searchParams }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Your week</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">
        A short note on any wallet&apos;s last seven days: what it is worth, what moved it, what was traded and what deserves a second look. Written from the numbers, in plain words.
      </p>
      <Suspense fallback={<div className="skeleton h-64 rounded-card" aria-label="Loading the week" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ searchParams }: Props) {
  const raw = (await searchParams).address;
  return <WeeklyDigest initial={Array.isArray(raw) ? raw[0] : raw} />;
}
