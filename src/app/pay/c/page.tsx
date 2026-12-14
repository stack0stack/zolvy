import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Checkout } from "@/components/pay";
import { money, readPayLink } from "@/lib/pay";
import { shareMeta } from "@/lib/site";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const pick = (params: Record<string, string | string[] | undefined>) => (key: string) => {
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const link = readPayLink(pick(await searchParams));
  const title = link ? (link.amount > 0 ? `Pay ${money(link.amount, link.cur)} to ${link.label}` : `Pay ${link.label} any amount`) : "Checkout";
  const description = link ? `${link.item ? `For ${link.item}. ` : ""}Pay with any Solana token you hold. ${link.label} receives USDC.` : "Pay with any Solana token.";
  return { title, description, robots: { index: false }, ...shareMeta(title, description) };
}

export default function Page({ searchParams }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <Suspense fallback={<div className="skeleton h-[420px] rounded-card" aria-label="Loading the checkout" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ searchParams }: Props) {
  const link = readPayLink(pick(await searchParams));
  if (!link) {
    return (
      <div className="rounded-card bg-card p-5">
        <h1 className="text-lg font-bold">This payment link is not complete</h1>
        <p className="mt-1 text-muted">Part of the link is missing or was changed. Ask the shop to send it again, or make your own.</p>
        <Link href="/pay" className="press mt-4 inline-flex min-h-12 items-center rounded-full bg-raised px-5 font-semibold">Make a payment link</Link>
      </div>
    );
  }
  return (
    <>
      <h1 className="sr-only">{link.amount > 0 ? `Pay ${money(link.amount, link.cur)} to ${link.label}` : `Pay ${link.label} any amount`}</h1>
      <Checkout link={link} />
    </>
  );
}
