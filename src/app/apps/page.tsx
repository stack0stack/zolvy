import type { Metadata } from "next";
import { Toc } from "@/components/toc";

export const metadata: Metadata = {
  title: "Solana apps directory",
  description: "Well known Solana apps for swapping, lending, staking, NFTs and exploring, each with its address so you can check you are on the right site.",
};

const GROUPS: { id: string; title: string; apps: { name: string; host: string; does: string }[] }[] = [
  {
    id: "trade", title: "Swap and trade",
    apps: [
      { name: "Jupiter", host: "jup.ag", does: "Finds the best swap route across Solana exchanges. Zolvy's swaps run through it." },
      { name: "Raydium", host: "raydium.io", does: "A large exchange with pools for most Solana tokens." },
      { name: "Orca", host: "orca.so", does: "An exchange known for concentrated liquidity pools." },
      { name: "Meteora", host: "meteora.ag", does: "Pools with dynamic fees, popular for new launches." },
      { name: "Drift", host: "drift.trade", does: "Perpetual futures and spot trading with leverage." },
      { name: "Pump.fun", host: "pump.fun", does: "Where many memecoins are created. Most of them go to zero." },
    ],
  },
  {
    id: "earn", title: "Lend, borrow and stake",
    apps: [
      { name: "Kamino", host: "kamino.finance", does: "Lending, borrowing and automated liquidity strategies." },
      { name: "Marinade", host: "marinade.finance", does: "Stake SOL and receive a liquid staking token." },
      { name: "Jito", host: "jito.network", does: "Liquid staking that shares extra validator rewards." },
      { name: "Sanctum", host: "sanctum.so", does: "Swap between liquid staking tokens." },
    ],
  },
  {
    id: "nft", title: "NFTs",
    apps: [
      { name: "Magic Eden", host: "magiceden.io", does: "A marketplace for NFTs on Solana and other chains." },
      { name: "Tensor", host: "tensor.trade", does: "An NFT marketplace built for active traders." },
    ],
  },
  {
    id: "wallets", title: "Wallets",
    apps: [
      { name: "Phantom", host: "phantom.com", does: "A widely used wallet app and browser extension." },
      { name: "Solflare", host: "solflare.com", does: "A wallet app and extension with staking built in." },
      { name: "Backpack", host: "backpack.app", does: "A wallet with an exchange attached." },
    ],
  },
  {
    id: "explore", title: "Explore the chain",
    apps: [
      { name: "Solscan", host: "solscan.io", does: "Look up any transaction, wallet or token." },
      { name: "GeckoTerminal", host: "www.geckoterminal.com", does: "Charts and pool data for onchain tokens, by CoinGecko." },
      { name: "CoinGecko", host: "www.coingecko.com", does: "Prices, market caps and news for the whole market." },
    ],
  },
];

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Solana apps</h1>
      <p className="mt-1 max-w-[72ch] text-muted">
        Well known apps and the address each one lives at. They open in a new tab. Before you connect a wallet, check that the address bar shows exactly the address listed here.
      </p>
      <Toc items={GROUPS.map((g) => ({ id: g.id, label: g.title }))} />
      <div className="flex flex-col gap-4">
        {GROUPS.map((group) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="rounded-card bg-card px-5 py-4">
            <h2 id={`${group.id}-title`} className="font-semibold">{group.title}</h2>
            <ul className="mt-1">
              {group.apps.map((app) => (
                <li key={app.host} className="border-b border-line last:border-b-0">
                  <a href={`https://${app.host}`} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{app.name}</span>
                      <span className="block text-[15px] text-muted">{app.does}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[13px] text-brand-text">{app.host}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">Zolvy is not connected to these apps and does not review them. Being listed here is not a recommendation.</p>
    </main>
  );
}
