import Link from "next/link";
import { Suspense } from "react";
import { CoinTable, type CoinTab } from "@/components/coin-table";
import { getCategories, getCoins, movers } from "@/lib/markets";
import { PoweredBy } from "@/components/powered-by";

type Props = PageProps<"/category/[id]">;

export default function Page({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <Link href="/categories" className="flex min-h-11 items-center font-semibold text-brand-text">All categories</Link>
      <Suspense fallback={<div className="skeleton h-[560px] w-full rounded-[14px]" aria-label="Loading category" />}>
        <Category params={params} />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /></p>
    </main>
  );
}

async function Category({ params }: { params: Props["params"] }) {
  const { id } = await params;
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return <p className="rounded-card bg-card p-5">That category does not exist.</p>;
  const [rows, all] = await Promise.all([getCoins(id, "market_cap_desc", 100).catch(() => []), getCategories().catch(() => [])]);
  const name = all.find((c) => c.id === id)?.name ?? id.replace(/-/g, " ");
  if (rows.length === 0) return <p className="rounded-card bg-card p-5">No coins were found in this category.</p>;
  const tabs: CoinTab[] = [
    { id: "top", label: "Biggest", note: `The coins in ${name}, biggest first. More loads the next 100.`, rows, more: { category: id, order: "market_cap_desc" } },
    { id: "gainers", label: "Gainers", note: "Biggest 24 hour rises in this category.", rows: movers(rows, "up") },
    { id: "losers", label: "Losers", note: "Biggest 24 hour falls in this category.", rows: movers(rows, "down") },
  ];
  return (
    <>
      <h1 className="mb-3 font-display text-2xl font-bold tracking-tight capitalize">{name}</h1>
      <CoinTable tabs={tabs} />
    </>
  );
}
