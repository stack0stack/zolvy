import type { Metadata } from "next";
import { Remit } from "@/components/remit";
import { shareMeta } from "@/lib/site";

const TITLE = "Send money home";
const DESCRIPTION = "What your family receives in their own money when you send it as USDC on Solana, at live CoinGecko rates, and one USDC in 20 currencies.";

export const metadata: Metadata = { title: TITLE, description: DESCRIPTION, ...shareMeta(TITLE, DESCRIPTION) };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Send money home</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">
        Sending money abroad through a bank can take days and cost a lot. As USDC on Solana it arrives in seconds for a fraction of a cent. See what the other side receives in their own money.
      </p>
      <Remit />
    </main>
  );
}
