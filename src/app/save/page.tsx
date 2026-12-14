import type { Metadata } from "next";
import { SavePlan } from "@/components/save-plan";
import { shareMeta } from "@/lib/site";

const TITLE = "Savings plan calculator";
const DESCRIPTION = "What a small amount put into SOL, BTC or another coin every week or month would be worth today, in your own money.";

export const metadata: Metadata = { title: TITLE, description: DESCRIPTION, ...shareMeta(TITLE, DESCRIPTION) };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Savings plan</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">
        Buying a little on a schedule, instead of all at once, is how many people save. See what it would have done with real prices, in your own money.
      </p>
      <SavePlan />
    </main>
  );
}
