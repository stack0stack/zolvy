import type { Metadata } from "next";
import { PayMaker } from "@/components/pay";
import { shareMeta } from "@/lib/site";

const TITLE = "Get paid in any token";
const DESCRIPTION = "Set a price in euros, pounds, ringgit, naira, pesos or your own money. Customers pay with any Solana token they hold and you receive USDC.";

export const metadata: Metadata = { title: TITLE, description: DESCRIPTION, ...shareMeta(TITLE, DESCRIPTION) };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Get paid in any token</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">
        Price something in your own money and show a QR code. Your customer pays with whatever Solana token they hold, it is swapped on the way, and you receive exactly the price in USDC.
      </p>
      <PayMaker />
    </main>
  );
}
