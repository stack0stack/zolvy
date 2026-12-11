import type { Metadata } from "next";
import { ConvertTool } from "@/components/tools";

export const metadata: Metadata = { title: "Solana token converter", description: "Turn any Solana token amount into US dollars and SOL, or see how much your dollars buy." };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Converter</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">Work out what an amount of any token or coin is worth, in dollars and in SOL, at the live price.</p>
      <ConvertTool />
    </main>
  );
}
