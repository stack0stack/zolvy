import type { Metadata } from "next";
import { Suspense } from "react";
import { LaunchBoard } from "@/components/launch-board";
import { getLaunchpad } from "@/lib/traders";
import { DidNotLoad } from "@/components/did-not-load";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Launchpad: pump.fun tokens by bonding curve progress",
  description: "Pump.fun tokens on Solana in three live columns: on the curve, about to graduate, and just graduated. Each one shows its curve progress, age and the buys and sells of the last hour.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Launchpad</h1>
      <p className="mt-1 mb-4 max-w-[76ch] text-muted">
        New pump.fun tokens start on a bonding curve: the price rises as people buy. When the curve fills up the token graduates to an open exchange pool. Most never get there, and most that do still lose their value.
      </p>
      <Suspense fallback={<Loading />}>
        <Boards />
      </Suspense>
      <p className="mt-3 text-sm text-muted"><PoweredBy /> The board refreshes on its own about every 15 seconds. Tokens slide when they change place.</p>
    </main>
  );
}

/** Shaped like the board: four tiles, then three columns. */
function Loading() {
  return (
    <div aria-label="Loading launchpad" className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-[76px] rounded-[14px]" />
        ))}
      </div>
      <div className="skeleton h-20 rounded-[14px]" />
      <div className="grid gap-4 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`skeleton h-[640px] rounded-[14px] ${i > 0 ? "hidden xl:block" : ""}`} />
        ))}
      </div>
    </div>
  );
}

async function Boards() {
  const data = await getLaunchpad().catch(() => null);
  if (!data) return <DidNotLoad className="rounded-card bg-card p-5">The launchpad did not load.</DidNotLoad>;
  return <LaunchBoard initial={data} />;
}
