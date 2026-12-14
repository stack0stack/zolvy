import type { Metadata } from "next";
import { WidgetMaker } from "@/components/widget-maker";
import { shareMeta } from "@/lib/site";

const TITLE = "Widgets for your site";
const DESCRIPTION = "Put a live Solana token card with Zolvy's check, or a pay button that takes any token, on any website.";

export const metadata: Metadata = { title: TITLE, description: DESCRIPTION, ...shareMeta(TITLE, DESCRIPTION) };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Widgets for your site</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">Copy one line of code to show a live token card with Zolvy&apos;s check, or a button that lets anyone pay you with any Solana token.</p>
      <WidgetMaker />
    </main>
  );
}
