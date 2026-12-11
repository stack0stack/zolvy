import type { Metadata } from "next";
import { Suspense } from "react";
import { YourNews } from "@/components/your-news";
import { getNews } from "@/lib/onchain";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Crypto news",
  description: "The latest crypto headlines, gathered by CoinGecko.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="mb-3 font-display text-2xl font-bold tracking-tight">News</h1>
      <Suspense fallback={<div className="skeleton h-[480px] w-full rounded-[14px]" aria-label="Loading news" />}>
        <Feed />
      </Suspense>
    </main>
  );
}

async function Feed() {
  const items = await getNews().catch(() => []);
  if (items.length === 0) {
    return <DidNotLoad className="rounded-card bg-card p-5">News did not load.</DidNotLoad>;
  }
  return (
    <>
      <YourNews items={items} />
      <ul className="rounded-card bg-card px-4">
        {items.map((item) => (
          <li key={item.url} className="border-b border-line last:border-b-0">
            <a href={item.url} target="_blank" rel="noopener" className="flex gap-3 py-4">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{item.title}</span>
                <span className="mt-1 block text-[13px] text-muted">
                  {item.source} · <time dateTime={item.postedAt}>{item.postedAt.slice(0, 10)} {item.postedAt.slice(11, 16)} UTC</time>
                </span>
              </span>
              {item.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image} alt="" width={88} height={64} loading="lazy" className="h-16 w-[88px] shrink-0 rounded-xl bg-raised object-cover" />
              )}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> Each story opens on its publisher&apos;s site.</p>
    </>
  );
}
