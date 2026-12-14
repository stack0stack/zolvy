import type { Metadata } from "next";
import { SettingsForm } from "@/components/tools";
import { YourMoneySetting } from "@/components/local-money";

export const metadata: Metadata = { title: "Settings", description: "Choose how long saved wallets stay unlocked, the starting buy amount, and back up your lists." };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">How Zolvy behaves on this device.</p>
      <YourMoneySetting />
      <SettingsForm />
    </main>
  );
}
