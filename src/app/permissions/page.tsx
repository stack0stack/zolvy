import type { Metadata } from "next";
import { Permissions } from "@/components/permissions";

export const metadata: Metadata = {
  title: "Token permissions",
  description: "See which apps can still move tokens out of your Solana wallet, and take the permission back in one tap.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[860px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Token permissions</h1>
      <p className="mt-1 mb-4 max-w-[72ch] text-muted">
        Some apps ask for permission to move your tokens later, and keep it after you stop using them. That forgotten permission is how many wallets get emptied. Check yours and remove what you do not need.
      </p>
      <Permissions />
    </main>
  );
}
