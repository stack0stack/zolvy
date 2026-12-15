import fs from "node:fs";
import path from "node:path";
import { Download, MousePointerClick, PlugZap, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { ExtensionConnect } from "@/components/extension-connect";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = {
  title: "Zolvy Check for your browser",
  description:
    "A small Zolvy button next to every Solana token address and ticker, on any site. Tap it for the answer (Clear, Slow down or Walk away), the reasons, a quote, alerts and Ask Zolvy.",
};

/** The version and size of the file people download, read when the page is built. */
function download(): { version: string | null; size: string | null } {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), "extension", "manifest.json"), "utf8")) as { version?: string };
    const bytes = fs.statSync(path.join(process.cwd(), "public", "zolvy-check.zip")).size;
    return { version: manifest.version ?? null, size: `${Math.max(1, Math.round(bytes / 1024))} KB` };
  } catch {
    return { version: null, size: null };
  }
}

/** A GIF recorded from the extension. Readers who turn motion off get its last frame as a still picture. */
function Clip({ name, width, height, alt, eager = false }: { name: string; width: number; height: number; alt: string; eager?: boolean }) {
  return (
    <picture>
      <source srcSet={`/extension/${name}.png`} media="(prefers-reduced-motion: reduce)" />
      <img src={`/extension/${name}.gif`} width={width} height={height} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" className="block h-auto w-full" />
    </picture>
  );
}

const FEATURES = [
  {
    gif: "post", width: 820, height: 720, narrow: false,
    title: "A button next to every token",
    text: "Full addresses, short ones like HXC3...pump and tickers like $BONK on X, Telegram and Discord all get the small Zolvy button. It fills in by itself as it comes into view.",
    points: ["A wallet says Wallet, a program says Program", "A ticker is matched to the token CoinGecko lists first", "A ticker with no Solana token says so"],
    alt: "A demo feed of made-up accounts: Zolvy buttons next to a contract address, the tickers $BONK, $WIF and $JUP and a wallet fill in with their answers, then the $BONK panel and the contract's panel open",
  },
  {
    gif: "checks", width: 480, height: 740, narrow: true,
    title: "One tap, the reasons behind the answer",
    text: "The panel shows the answer, the risk score and every check, grouped by the question it answers. Tap a check to read why it matters and what you can do about it.",
    points: ["Can you sell it again?", "Who controls it?", "Is anyone actually trading it?"],
    alt: "The Zolvy panel for a token with its answer and risk score: the list of checks scrolls, and one check opens to show why it matters, how it is judged and what you can do",
  },
  {
    gif: "trade", width: 480, height: 740, narrow: true,
    title: "Buy or sell with your own wallet",
    text: "Type an amount in SOL or dollars and see what your wallet holds, a live quote and what selling straight back would return. The trade opens in Zolvy with everything filled in, and you sign in your own wallet.",
    points: ["Min, 25%, 50%, 75% and Max from your balance", "A warning before you go over what you hold", "The extension itself never signs or sends anything"],
    alt: "The Trade tab with no wallet saved: 0.25 SOL gets a live quote in tokens, the amount switches to dollars, then selling $10 worth shows the SOL you would get. It stops at the quote, nothing is signed",
  },
  {
    gif: "panels", width: 960, height: 651, narrow: false,
    title: "Keep several tokens open",
    text: "Panels stay until you close them. Move one by its top bar, fold it into a small bar with the answer, and open the next token next to it.",
    points: ["Up to eight at once", "A folded panel still shows its answer", "The close button or Escape closes the one you are using"],
    alt: "Two Zolvy panels open on a demo feed: one is dragged to the side by its top bar, the other is folded to a bar that still shows its answer and opened again",
  },
  {
    gif: "select", width: 820, height: 800, narrow: false,
    title: "Select any address",
    text: "Highlight an address anywhere and a Check on Zolvy button appears next to it. Right click on a selection or a link works too.",
    points: ["A wallet opens its report: worth, profit and biggest holdings", "Works on pages Zolvy has never seen", "Nothing is looked up until you tap"],
    alt: "An address in a post is highlighted with the mouse, a Check on Zolvy button appears, and a wallet report opens",
  },
  {
    gif: "popup", width: 400, height: 590, narrow: true,
    title: "Everything from the toolbar",
    text: "The Zolvy Check icon opens a search by name or address, the tokens found on the page you are on, your watchlist with price alerts, and what is trending with its answers.",
    points: ["Only Clear filters the trending list", "Alerts arrive as a notice on this computer", "Settings switch it off for any site"],
    alt: "The Zolvy Check popup: typing bonk lists matches, the Bonk check opens, then the Trending tab fills with answers",
  },
  {
    gif: "week", width: 400, height: 590, narrow: true,
    title: "Your week, in your money",
    text: "Pick your money once, in Zolvy or in the popup's Settings. With your wallet's public address saved, the popup opens with what it is worth in that money, the change over 7 days, the week's trades and whether any app can still move your tokens.",
    points: ["IDR, EUR, NGN, PHP and 16 more, at CoinGecko's rate", "A notice once a week when your digest is ready", "Links to Get paid, Send money home and the tax report"],
    alt: "In the Zolvy Check popup, the wallet's week shows in dollars, Settings switches the money to IDR, and the Check tab then shows Rp 68.301, down Rp 3.454 in 7 days, 12 trades and no app able to move its tokens",
  },
  {
    gif: "money", width: 400, height: 590, narrow: true,
    title: "Prices and alerts in your money",
    text: "The token panel shows the price in your money under the dollar price. Price alerts are set in it, with quick steps from today's price, and checked in it every minute, so a move in the rate counts too.",
    points: ["About Rp 3.473 under $0.1887", "+10% fills Rp 3.821 for you", "The watchlist lists the alert in rupiah"],
    alt: "In the popup, typing JUP opens its panel with About Rp 3.473 under the dollar price; Alerts and more fills Rp 3.821 with +10%, the alert is saved, and the watchlist shows above Rp 3.821",
  },
];

/** Also new in 0.4. These happen in the browser's own menu and notices, which a page recording cannot show, so they are text. */
const NEW = [
  { title: "Convert any amount you select", text: "Select $25, 25 EUR, Rp 50.000 or 0.5 SOL on any page, right click and pick Convert with Zolvy: a notice gives it in your money, in dollars and in SOL at CoinGecko's rate." },
  { title: "A number on the icon", text: "When an alert fires or a watched token's answer changes, the toolbar icon counts it until you open the popup. The popup also links to Get paid, Send money home, Your week, the tax report and the savings plan." },
];

const STEPS = [
  { title: "Download the file", text: "Tap Download and unzip it. You get a folder called zolvy-check." },
  { title: "Open the extensions page", text: "In Chrome, Edge or Brave, type chrome://extensions in the address bar (edge://extensions in Edge, brave://extensions in Brave) and switch on Developer mode at the top right." },
  { title: "Load the folder", text: "Press Load unpacked and pick the zolvy-check folder. Pin Zolvy Check from the puzzle icon so it is one tap away." },
  { title: "Open any page with a token", text: "A small Zolvy button shows next to each Solana address and ticker. Tap it. You can also select an address, or right click it and pick Check on Zolvy." },
];

const SITES = ["Any site", "X", "pump.fun", "GMGN", "DEX Screener", "Birdeye", "Axiom", "Telegram Web", "Discord", "CoinGecko", "GeckoTerminal", "Solscan"];

const FAQ = [
  { q: "Is it free?", a: "Yes. Zolvy Check and the Zolvy app are free to use." },
  { q: "Which browsers does it work in?", a: "Chrome, Edge and Brave on a computer. Phones do not run browser extensions, so on a phone use the Zolvy app itself." },
  { q: "Why is it not in the Chrome Web Store yet?", a: "It is new. Until it is listed, it is added by hand with Load unpacked, which takes about a minute with the steps above." },
  { q: "Can it see my wallet or move my money?", a: "No. It reads token addresses on the page. To show your balance in Trade it uses your wallet's public address, only if you add it, and it never signs or sends anything." },
  { q: "Where do the answers come from?", a: "Zolvy runs up to 19 checks on data from the CoinGecko API (pools, holders, token security and trades) and from Solana itself. The app and Ask Zolvy use the same checks." },
  { q: "How do I turn it off on a site?", a: "Open Zolvy Check from the toolbar, go to Settings and switch off that site, or every site." },
  { q: "Is an answer advice?", a: "No. It describes what was found. A token that gets Clear can still fall in price." },
];

function DownloadButton({ version, size }: { version: string | null; size: string | null }) {
  return (
    <div>
      <a href="/zolvy-check.zip" download className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 font-semibold text-white">
        <Download aria-hidden="true" className="size-4" />
        Download Zolvy Check
      </a>
      <p className="mt-2 text-[13px] text-muted">
        {[version && `Version ${version}`, size, "Chrome, Edge and Brave on a computer"].filter(Boolean).join(", ")}
      </p>
    </div>
  );
}

export default function Page() {
  const file = download();
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-12 lg:px-6">
      <section aria-labelledby="hero-title" className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-text">
            <PlugZap aria-hidden="true" className="size-4" />
            Browser extension
          </p>
          <h1 id="hero-title" className="mt-1 font-display text-[30px] leading-tight font-bold tracking-tight lg:text-[36px]">
            The answer next to every token you see
          </h1>
          <p className="mt-3 max-w-[52ch] text-muted">
            Someone posts a token on X, or you open one on pump.fun. A small Zolvy button sits right next to it and already says Clear, Slow down or Walk away. Tap it and the reasons open on the spot, with the chart, a quote, alerts and Ask Zolvy.
          </p>
          <div className="mt-5 flex flex-wrap items-start gap-3">
            <DownloadButton version={file.version} size={file.size} />
            <a href="#install" className="press inline-flex min-h-12 items-center rounded-full bg-card px-5 font-semibold">How to add it</a>
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm text-muted">
            <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-up" />
            Free. It never asks for a wallet, a recovery phrase or a password.
          </p>
        </div>
        <figure className="min-w-0">
          <div className="overflow-hidden rounded-card border border-line bg-card">
            <Clip name="hero" width={960} height={634} eager alt="On a real CoinGecko page, the Zolvy button next to dogwifhat fills in with its answer, then its panel opens with the answer and the checks, and the Chart tab draws the price" />
          </div>
          <figcaption className="mt-2 text-[13px] text-muted">Recorded on a real CoinGecko page: the button by the token&apos;s name, then its panel.</figcaption>
        </figure>
      </section>

      <div className="mt-12 flex flex-col gap-12">
        {FEATURES.map((f, i) => (
          <section key={f.gif} aria-labelledby={`f-${f.gif}`} className="grid grid-cols-1 items-center gap-6 md:grid-cols-2 md:gap-10">
            <div className={`min-w-0 ${i % 2 ? "md:order-last" : ""}`}>
              <h2 id={`f-${f.gif}`} className="font-display text-[22px] leading-tight font-bold tracking-tight">{f.title}</h2>
              <p className="mt-2 text-muted">{f.text}</p>
              <ul className="mt-4 flex flex-col gap-2">
                {f.points.map((p) => (
                  <li key={p} className="flex gap-2.5">
                    <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className={`min-w-0 ${f.narrow ? "mx-auto w-full max-w-[380px]" : ""}`}>
              <div className="overflow-hidden rounded-card border border-line bg-card">
                <Clip name={f.gif} width={f.width} height={f.height} alt={f.alt} />
              </div>
            </div>
          </section>
        ))}
      </div>

      <section aria-labelledby="new-title" className="mt-14 rounded-card bg-card p-5">
        <h2 id="new-title" className="font-display text-[22px] leading-tight font-bold tracking-tight">Also new in version 0.4</h2>
        <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {NEW.map((n) => (
            <li key={n.title} className="min-w-0">
              <p className="font-semibold">{n.title}</p>
              <p className="mt-1 text-sm text-muted">{n.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_340px] md:items-start">
        <section id="install" aria-labelledby="steps-title" className="scroll-mt-20 rounded-card bg-card px-5 py-4">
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
          <div className="mt-3">
            <DownloadButton version={file.version} size={file.size} />
          </div>
          <ExtensionConnect />
        </section>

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
            <p className="mt-2 text-sm text-muted">On token pages of the sites above, a pill with the answer also sits at the bottom right, and the token&apos;s name gets the button too.</p>
          </section>
          <section aria-labelledby="safe-title" className="rounded-card bg-card px-5 py-4">
            <h2 id="safe-title" className="flex items-center gap-2 font-semibold">
              <ShieldCheck aria-hidden="true" className="size-[18px] text-up" />
              What it never does
            </h2>
            <p className="mt-1 text-sm text-muted">It never asks for a wallet, a recovery phrase or a password, and it cannot sign or send anything. It reads token addresses from the page and asks Zolvy for the answer.</p>
          </section>
        </div>
      </div>

      <section aria-labelledby="faq-title" className="mt-10">
        <h2 id="faq-title" className="font-display text-[22px] font-bold tracking-tight">Questions</h2>
        <div className="mt-3 divide-y divide-line rounded-card bg-card">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                {f.q}
                <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="pb-4 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <p className="mt-6 text-sm text-muted"><PoweredBy /> The answer describes what was found. It is not advice.</p>
    </main>
  );
}
