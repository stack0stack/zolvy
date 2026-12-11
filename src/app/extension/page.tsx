import { Download, MousePointerClick, PanelRight, PlugZap, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { ExtensionConnect } from "@/components/extension-connect";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Zolvy Check for your browser",
  description: "A small Zolvy button next to every Solana token address, on any site. Tap it for the answer (Clear, Slow down or Walk away), the chart, a buy quote, alerts and Ask Zolvy.",
};

const SITES = ["Any site", "X", "pump.fun", "GMGN", "DEX Screener", "Birdeye", "Axiom", "Telegram Web", "CoinGecko", "GeckoTerminal", "Solscan"];
const INSIDE = [
  { title: "Check", text: "Clear, Slow down or Walk away, the risk score and every check, each with why it matters." },
  { title: "Chart", text: "The price from 5 minutes to a day, with buys and sells." },
  { title: "Buy", text: "What your dollars get, and what selling it straight back would return. You buy in Zolvy with your own wallet." },
  { title: "Ask", text: "Ask Zolvy about the token in your own words, right in the panel." },
  { title: "Alerts", text: "A watchlist, price alerts and a notice when the answer changes." },
  { title: "Wallets", text: "Tap the button next to a wallet to see what it holds and how its trades went." },
];
const STEPS = [
  { title: "Download the file", text: "Tap Download below and unzip it. You get a folder called zolvy-check." },
  { title: "Open the extensions page", text: "In Chrome, Edge or Brave, type chrome://extensions in the address bar (edge://extensions in Edge) and switch on Developer mode at the top right." },
  { title: "Load the folder", text: "Press Load unpacked and pick the zolvy-check folder. Pin Zolvy Check from the puzzle icon so it is one tap away." },
  { title: "Open any page with a token", text: "A small Zolvy button shows next to each Solana address. Tap it. You can also select an address, or right click it and pick Check on Zolvy." },
];

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4 pt-4 pb-10 lg:px-6">
      <p className="flex items-center gap-2 text-sm font-semibold text-brand-text">
        <PlugZap aria-hidden="true" className="size-4" />
        Browser extension
      </p>
      <h1 className="mt-1 font-display text-[26px] leading-tight font-bold tracking-tight">Zolvy Check, next to every token address</h1>
      <p className="mt-2 max-w-[64ch] text-muted">
        Someone posts a token on X, or you open one on pump.fun. Zolvy Check puts a small Zolvy button right next to the address, on any site. Tap it and the answer opens on the spot, with the chart, a buy quote, alerts and Ask Zolvy. The whole Zolvy app sits in the side panel.
      </p>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_320px] md:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="steps-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="steps-title" className="font-semibold">Add it in four steps</h2>
            <ol className="mt-2">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-3 border-b border-line py-3 last:border-b-0">
                  <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-raised text-sm font-bold">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{s.title}</span>
                    <span className="block text-sm text-muted">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
            <a href="/zolvy-check.zip" download className="press mt-2 flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white">
              <Download aria-hidden="true" className="size-4" />
              Download Zolvy Check
            </a>
            <p className="mt-2 text-[13px] text-muted">Chrome, Edge and Brave on a computer. A store listing is not out yet, so it is added by hand as above.</p>
            <ExtensionConnect />
          </section>

          <section aria-labelledby="inside-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="inside-title" className="flex items-center gap-2 font-semibold">
              <PanelRight aria-hidden="true" className="size-[18px] text-brand-text" />
              What opens when you tap it
            </h2>
            <dl className="mt-2 grid grid-cols-1 gap-x-5 sm:grid-cols-2">
              {INSIDE.map((s) => (
                <div key={s.title} className="border-b border-line py-2.5">
                  <dt className="font-semibold">{s.title}</dt>
                  <dd className="text-sm text-muted">{s.text}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-muted">Everything else, from the markets to the launchpad and your wallet, opens in the side panel next to the page you are on.</p>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="where-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="where-title" className="flex items-center gap-2 font-semibold">
              <MousePointerClick aria-hidden="true" className="size-[18px] text-brand-text" />
              Where it shows
            </h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {SITES.map((s) => (
                <li key={s} className="rounded-full bg-raised px-3 py-1.5 text-sm font-semibold">{s}</li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted">The button sits next to full addresses and short ones like HXC3...pump. On token pages of the sites above, a pill with the answer also sits at the bottom right.</p>
          </section>
          <section aria-labelledby="safe-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="safe-title" className="flex items-center gap-2 font-semibold">
              <ShieldCheck aria-hidden="true" className="size-[18px] text-up" />
              What it never does
            </h2>
            <p className="mt-1 text-sm text-muted">It never asks for a wallet, a recovery phrase or a password, and it cannot sign or send anything. It reads token addresses from the page and asks Zolvy for the answer. It can be switched off for any site in its popup.</p>
          </section>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted"><PoweredBy /> The answer describes what was found. It is not advice.</p>
    </main>
  );
}
