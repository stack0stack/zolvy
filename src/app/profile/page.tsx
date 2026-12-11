import type { Metadata } from "next";
import { Profile } from "@/components/profile";

export const metadata: Metadata = {
  title: "Profile and wallets",
  description: "Connect, create or import Solana wallets, see every token in US dollars, receive with a QR code, send and review your history.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="mb-3 font-display text-2xl font-bold tracking-tight">Profile</h1>
      <Profile />
    </main>
  );
}
