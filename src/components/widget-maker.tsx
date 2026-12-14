"use client";

import { Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { isAddress } from "@/lib/address";
import { useOrigin } from "@/lib/store";

const EXAMPLES = [
  { symbol: "JUP", address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { symbol: "BONK", address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { symbol: "WIF", address: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" },
];
const INPUT = "min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 text-base outline-none focus-visible:border-brand-text";

function Snippet({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3">
      <pre aria-label={label} className="overflow-x-auto rounded-[14px] bg-raised p-3 text-[13px] leading-relaxed whitespace-pre-wrap break-all"><code>{code}</code></pre>
      <button type="button" onClick={async () => { await navigator.clipboard.writeText(code).catch(() => undefined); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="press mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-raised px-4 font-semibold">
        <Copy aria-hidden="true" className="size-4" /> {copied ? "Copied" : "Copy the code"}
      </button>
    </div>
  );
}

/** Builds the code a website pastes in: a token card in an iframe, and a pay button for a payment link. */
export function WidgetMaker() {
  const [address, setAddress] = useState(EXAMPLES[0].address);
  const [theme, setTheme] = useState<"auto" | "light" | "dark">("auto");
  const [link, setLink] = useState("");
  const origin = useOrigin();
  const ok = isAddress(address.trim());
  const src = `${origin}/widget/t/${address.trim()}${theme === "auto" ? "" : `?theme=${theme}`}`;
  const iframe = `<iframe src="${src}" title="Token price and check by Zolvy" width="360" height="150" style="border:0" loading="lazy"></iframe>`;
  const payOk = /^https?:\/\/[^\s"<>]+\/pay\/c\?[^\s"<>]+$/.test(link.trim());
  const button = `<a href="${link.trim()}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 22px;border-radius:999px;background:#2B3FE0;color:#fff;font:600 16px system-ui,sans-serif;text-decoration:none">Pay with any Solana token</a>`;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section aria-labelledby="w-token" className="min-w-0 rounded-card bg-card p-5">
        <h2 id="w-token" className="text-lg font-bold">Token card</h2>
        <p className="mt-1 text-sm text-muted">Price, 24 hour move and Zolvy&apos;s answer before buying, for a blog, a community page or a project site. It updates every minute.</p>
        <label className="mt-4 block text-sm font-semibold">
          Token address
          <input value={address} onChange={(e) => setAddress(e.target.value)} spellCheck={false} autoComplete="off" className={`${INPUT} mt-1 font-mono text-[15px]`} />
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((x) => (
            <button key={x.symbol} type="button" onClick={() => setAddress(x.address)} aria-pressed={address === x.address} className={`press min-h-9 rounded-full px-3 text-sm font-semibold ${address === x.address ? "bg-brand text-white" : "bg-raised"}`}>
              {x.symbol}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-sm font-semibold">
            Theme
            <select value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)} className="min-h-9 rounded-full border border-line bg-canvas px-3 text-base">
              <option value="auto">Follow the visitor</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </div>
        {ok && origin ? (
          <>
            <p className="mt-4 text-sm font-semibold">Preview</p>
            <iframe key={src} src={src} title="Preview of the token card" width="360" height="150" className="mt-1 max-w-full border-0" loading="lazy" />
            <Snippet code={iframe} label="Code for the token card" />
          </>
        ) : (
          <p className="mt-4 text-sm font-semibold text-down">That is not a Solana token address.</p>
        )}
      </section>
      <section aria-labelledby="w-pay" className="min-w-0 rounded-card bg-card p-5">
        <h2 id="w-pay" className="text-lg font-bold">Pay button</h2>
        <p className="mt-1 text-sm text-muted">
          For a shop or a creator. <Link href="/pay" className="font-semibold text-brand-text underline underline-offset-2">Make a payment link</Link> in your own money, paste it here, and put the button on your site. Customers pay with any token; you get USDC.
        </p>
        <label className="mt-4 block text-sm font-semibold">
          Your payment link
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder={`${origin}/pay/c?to=...`} spellCheck={false} autoComplete="off" className={`${INPUT} mt-1 font-mono text-[15px]`} />
        </label>
        {payOk ? (
          <>
            <p className="mt-4 text-sm font-semibold">Preview</p>
            <a href={link.trim()} target="_blank" rel="noopener" className="press mt-1 inline-block rounded-full bg-[#2B3FE0] px-[22px] py-[14px] font-semibold text-white">
              Pay with any Solana token
            </a>
            <Snippet code={button} label="Code for the pay button" />
          </>
        ) : (
          <p className="mt-3 text-sm text-muted">{link ? "That is not a Zolvy payment link. It starts with your Zolvy address and /pay/c?." : "The button appears once a link is pasted."}</p>
        )}
        <p className="mt-5 text-sm text-muted">The same link also works as a Blink: post it on X and wallets that read Blinks show the price with pay buttons right in the post.</p>
      </section>
    </div>
  );
}
