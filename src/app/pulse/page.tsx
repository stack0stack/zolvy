import type { Metadata } from "next";
import { PulseBoard } from "@/components/pulse-board";

export const metadata: Metadata = { title: "Pulse: new Solana pairs live", description: "New pairs, trending pools and young tokens that already have real pool money, updating on their own." };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Pulse</h1>
      <p className="mt-1 mb-4 max-w-[70ch] text-muted">New pairs, trending pools and young tokens that already have real pool money, updating on their own.</p>
      <PulseBoard />
    </main>
  );
}
