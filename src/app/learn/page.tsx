import type { Metadata } from "next";
import Link from "next/link";
import { Toc } from "@/components/toc";

export const metadata: Metadata = {
  title: "Crypto words explained in one sentence",
  description: "Liquidity, market cap, slippage, mint authority, honeypot and more, each explained in plain words with why it matters before you buy.",
};

const GROUPS: { id: string; title: string; terms: { word: string; means: string; why: string }[] }[] = [
  {
    id: "basics", title: "The basics",
    terms: [
      { word: "Token", means: "A coin that lives on a blockchain such as Solana.", why: "Anyone can make one in minutes, so a token existing proves nothing about its value." },
      { word: "Wallet", means: "The thing that holds your keys and signs for you.", why: "Whoever has the keys controls the money. Zolvy never asks you to type your phrase into a website you do not trust." },
      { word: "Address", means: "The public name of a wallet or token, a long string of letters and numbers.", why: "Two tokens can share a name but never an address. Always check the address." },
      { word: "SOL", means: "The coin of the Solana network.", why: "You pay network fees in SOL and most tokens are bought with it, so keep a little spare." },
      { word: "Swap", means: "Trading one token for another in a single step.", why: "The price you get depends on how much money sits in the pool you trade against." },
    ],
  },
  {
    id: "price", title: "Price and size",
    terms: [
      { word: "Market cap", means: "The price multiplied by the tokens in circulation.", why: "It tells you how big a token is. A low price alone does not mean cheap." },
      { word: "Fully diluted value", means: "The price multiplied by every token that will ever exist.", why: "If it is far above the market cap, many tokens are still waiting to be released and sold." },
      { word: "Volume", means: "The dollars traded in a period, usually 24 hours.", why: "High volume means people are active. Volume that suddenly appears can also be faked." },
      { word: "Candle", means: "One bar on a chart showing the open, high, low and close of a time slice.", why: "A 1 minute candle shows noise. A 1 day candle shows the trend." },
    ],
  },
  {
    id: "pools", title: "Pools and selling",
    terms: [
      { word: "Pool", means: "A pot holding two tokens that people trade against.", why: "It is where your buy and sell actually happen." },
      { word: "Liquidity", means: "The money sitting in a pool, called pool money in Zolvy.", why: "Little pool money means a small sale crashes the price, and you may not get out." },
      { word: "Exit meter", means: "Zolvy's five notches showing how easy a token is to sell again.", why: "New buyers check the price and forget to check the exit." },
      { word: "Price impact", means: "How much your own trade moves the price.", why: "A 9% impact means you lose 9% the moment you trade." },
      { word: "Slippage", means: "The gap between the quoted price and the price you end up with.", why: "The \"At worst\" line on a quote is the least you can receive." },
    ],
  },
  {
    id: "safety", title: "Safety checks",
    terms: [
      { word: "Mint authority", means: "The power to create more of a token.", why: "If someone still has it, they can print tokens and shrink the value of yours." },
      { word: "Freeze authority", means: "The power to freeze a token inside your wallet.", why: "A frozen token cannot be sold." },
      { word: "Honeypot", means: "A token you can buy but cannot sell.", why: "The chart looks great because nobody is able to leave." },
      { word: "Top holders", means: "The wallets that own the most of a token.", why: "When ten wallets hold most of it, one sale can drop the price." },
      { word: "Rug pull", means: "The creators take the pool money and vanish.", why: "Very new pools with little money and a big creator share are where this happens most." },
    ],
  },
  {
    id: "people", title: "Traders and copying",
    terms: [
      { word: "Realised profit", means: "Money a wallet has actually locked in by selling.", why: "It is the profit that exists. Open profit can still disappear." },
      { word: "Open profit", means: "What a wallet would make if it sold everything now.", why: "A big number here in tokens that are hard to sell is mostly on paper." },
      { word: "Copy trade", means: "Making the same trade a wallet you follow just made.", why: "In Zolvy you always check the token and sign yourself. Nothing trades for you." },
      { word: "Whale", means: "A wallet that trades in large amounts.", why: "A big buy is a fact, not a promise that the price will rise." },
    ],
  },
];

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[860px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Learn the words</h1>
      <p className="mt-1 max-w-[70ch] text-muted">Every term Zolvy uses, in one sentence, with the reason it matters before you buy.</p>
      <Toc items={GROUPS.map((g) => ({ id: g.id, label: g.title }))} />
      <div className="flex flex-col gap-4">
        {GROUPS.map((group) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="rounded-card bg-card px-5 py-4">
            <h2 id={`${group.id}-title`} className="font-semibold">{group.title}</h2>
            <dl className="mt-1">
              {group.terms.map((t) => (
                <div key={t.word} className="border-b border-line py-3 last:border-b-0">
                  <dt className="font-semibold">{t.word}</dt>
                  <dd className="mt-0.5">{t.means}</dd>
                  <dd className="mt-0.5 text-[15px] text-muted">Why it matters: {t.why}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="mt-4 text-muted">
        Ready to try it on a real token? <Link href="/scan" className="font-semibold text-brand-text underline underline-offset-2">Scan one now</Link>.
      </p>
    </main>
  );
}
