import type { Metadata } from "next";
import { Suspense } from "react";
import { TaxReport } from "@/components/tax";
import { shareMeta } from "@/lib/site";

const TITLE = "Crypto tax report";
const DESCRIPTION = "Every swap in a Solana wallet priced at the moment it happened, in your own money: gains and losses for the year, with a CSV for your accountant.";

export const metadata: Metadata = { title: TITLE, description: DESCRIPTION, ...shareMeta(TITLE, DESCRIPTION) };

type Props = { searchParams: Promise<{ address?: string | string[] }> };

export default function Page({ searchParams }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Tax report</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">
        Every swap priced at the moment it happened, in your own money. See the year&apos;s gains and losses and download them as a spreadsheet for your accountant or tax tool.
      </p>
      <Suspense fallback={<div className="skeleton h-64 rounded-card" aria-label="Loading the report" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ searchParams }: Props) {
  const raw = (await searchParams).address;
  return <TaxReport initial={Array.isArray(raw) ? raw[0] : raw} />;
}
