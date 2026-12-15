"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set; a check mark is the paid state)
import { Check, ChevronDown, Copy, ExternalLink, Printer, QrCode as QrIcon, Share2, Store, Users, Wallet } from "lucide-react";
import Link from "next/link";
import qrcode from "qrcode-generator";
import { useEffect, useMemo, useState } from "react";
import { isAddress, SOL_MINT } from "@/lib/address";
import { exitLevel } from "@/lib/exit";
import { shortAddress, usd, usdCompact } from "@/lib/format";
import { getJson } from "@/lib/get-json";
import { CURRENCIES, isCurrency, isOpenAmount, money, moneyPrice, newTag, quickAmounts, payQuery, solanaPayUrl, TOKEN_PROGRAM, USDC_MINT, usdcRaw, usdcText, type CurrencyCode, type PayCheck, type PayLink } from "@/lib/pay";
import { buildOpenTokenAccount, toBase64 } from "@/lib/keys";
import { useOrigin, useStoredList, useStoredText } from "@/lib/store";
import { movedAmount } from "@/lib/tx-watch";
import { Logo } from "./token-input";
import { PoweredBy } from "./powered-by";
import { useTxReceipt } from "./tx-receipt";
import { useLoad } from "./use-load";
import { useWallet } from "./wallet-provider";
import { Switch } from "./small";

const BTN = "press inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold";
const INPUT = "mt-1 min-h-12 w-full rounded-[14px] border border-line bg-canvas px-4 text-base outline-none focus-visible:border-brand-text";
const LABEL = "block text-sm font-semibold";

type Rates = { rates: Partial<Record<CurrencyCode, number>>; at: number | null; receiver: { address: string; ready: boolean; deposit?: number } | null };
type Paid = { signature: string; usdc: string; from: string; time: number | null };
type Saved = { link: PayLink; paid?: Paid };

/** A POST that is never repeated by itself: it builds a payment. */
async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? "The request did not go through. Try again.");
  return json;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);
/** The price as words: "EUR 12.50", or "Any amount" for a tip jar. */
const priceOf = (link: PayLink) => (isOpenAmount(link) ? "Any amount" : money(link.amount, link.cur));
const time = (s: number | null | undefined) => (s ? new Date(s * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
const origin = () => (typeof window === "undefined" ? "" : window.location.origin);
/** Only called from event handlers and from parts that render after a tap, never in the first render. */
export const checkoutUrl = (link: PayLink) => `${origin()}/pay/c?${payQuery(link)}`;

/** A QR code drawn as one SVG path, dark on white so every camera reads it in both themes. */
export function QrCode({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const cells = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const size = qr.getModuleCount();
    let path = "";
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
    return { size, path };
  }, [text]);
  return (
    <svg role="img" aria-label={label} viewBox={`-2 -2 ${cells.size + 4} ${cells.size + 4}`} className={`w-full rounded-2xl bg-white ${className}`}>
      <path d={cells.path} fill="#14162b" />
    </svg>
  );
}

function Verdict({ check }: { check: PayCheck }) {
  const tone = check.level === "good" ? "text-up" : check.level === "caution" ? "text-caution" : "text-down";
  return <p className={`mt-2 text-sm font-semibold ${tone}`}>{check.words}</p>;
}

function PaidCard({ paid, link }: { paid: Paid; link: PayLink }) {
  return (
    <div role="status" className="flex items-start gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-up/15 text-up">
        <Check aria-hidden="true" className="size-6" strokeWidth={2.6} />
      </span>
      <div className="min-w-0">
        <p className="font-display text-xl font-bold">Paid</p>
        <p className="mt-0.5 text-sm">
          {usdcText(paid.usdc)}{isOpenAmount(link) ? "" : ` for ${money(link.amount, link.cur)}`}, from {shortAddress(paid.from)}
          {paid.time ? ` at ${time(paid.time)}` : ""}.
        </p>
        <a href={`https://solscan.io/tx/${paid.signature}`} target="_blank" rel="noopener" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-text underline underline-offset-2">
          View on Solscan <ExternalLink aria-hidden="true" className="size-3.5" />
        </a>
      </div>
    </div>
  );
}

/** Asks Solana every few seconds whether the link's USDC has landed in the shop's account, and stops once it has. */
function usePaymentStatus(link: PayLink | null, known?: Paid) {
  const key = link ? payQuery(link) : "";
  const [found, setFound] = useState<{ key: string; paid: Paid } | null>(null);
  const [slow, setSlow] = useState(false);
  const paid = known ?? (found?.key === key ? found.paid : null);
  useEffect(() => {
    if (!key || paid) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    let misses = 0;
    const ask = () =>
      getJson<{ paid: Paid | null }>(`/api/pay/status?${key}`, { tries: 1 })
        .then((r) => {
          if (stop) return;
          misses = 0;
          setSlow(false);
          if (r.paid) setFound({ key, paid: r.paid });
          else timer = setTimeout(ask, 5000);
        })
        .catch(() => {
          if (stop) return;
          misses += 1;
          setSlow(misses >= 2);
          timer = setTimeout(ask, Math.min(30_000, 5000 * misses));
        });
    ask();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [key, paid]);
  return { paid, slow };
}

/** The shop's page: make a payment link in its own money, show it as a QR code, and watch for the payment. */
export function PayMaker() {
  const { active } = useWallet();
  const saved = useStoredList<Saved>("zolvy:pay-links", 20);
  const [label, setLabel] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [savedCur, saveCur] = useStoredText("zolvy:pay-cur");
  const [curPick, setCur] = useState<CurrencyCode | null>(null);
  const cur: CurrencyCode = curPick ?? (isCurrency(savedCur) ? savedCur : "EUR");
  const [item, setItem] = useState("");
  const [current, setCurrent] = useState<PayLink | null>(null);
  const [problem, setProblem] = useState("");
  const [people, setPeople] = useState(1);
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<PayLink[] | null>(null);
  const wallet = to.trim() || active?.address || "";
  const rates = useLoad<Rates>(`/api/pay/rates${isAddress(wallet) ? `?to=${wallet}` : ""}`, 60_000);
  const rate = rates.data?.rates[cur];
  const price = Number(amount.replace(",", "."));
  const receive = rate && price > 0 ? usdcText(usdcRaw(price, rate, 0)) : null;

  function make(e: React.FormEvent) {
    e.preventDefault();
    if (!isAddress(wallet)) return setProblem("Enter the Solana wallet that should receive the USDC.");
    if (!open && !(price > 0)) return setProblem("Enter a price above zero, or let the customer choose the amount.");
    if (!label.trim()) return setProblem("Enter your shop or your name, so the customer knows who they pay.");
    setProblem("");
    const t = Math.floor(Date.now() / 1000);
    const what = item.trim().slice(0, 40);
    // A split bill is one link per person, each for an equal share rounded up to the cent, each with its own tag.
    const split = open ? 1 : people;
    const each = open ? 0 : split > 1 ? Math.ceil((price / split) * 100) / 100 : Math.round(price * 100) / 100;
    const tags = new Set<number>();
    while (tags.size < split) tags.add(newTag());
    const links: PayLink[] = [...tags].map((tag, i) => ({
      to: wallet, amount: each, cur, label: label.trim().slice(0, 40), tag, t,
      item: split > 1 ? `${i + 1} of ${split} shares${what ? `, ${what}` : ""}` : item.trim().slice(0, 60),
    }));
    // The money used last is the first choice next time, so a shop does not pick it every time.
    saveCur(cur);
    saved.update((list) => [...links.map((link) => ({ link })), ...list]);
    setGroup(split > 1 ? links : null);
    setCurrent(links[0]);
    setTimeout(() => document.getElementById("pay-link")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  const known = current ? saved.list.find((s) => s.link.tag === current.tag && s.link.t === current.t)?.paid : undefined;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <form onSubmit={make} className="min-w-0 rounded-card bg-card p-5" noValidate>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Store aria-hidden="true" className="size-[18px]" /> Ask for a payment
        </h2>
        <label className={`${LABEL} mt-4`}>
          Shop or your name
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder="Kopi Senja" className={INPUT} />
        </label>
        <label className={`${LABEL} mt-4`}>
          Wallet that receives USDC
          <input value={to} onChange={(e) => setTo(e.target.value)} placeholder={active ? `${shortAddress(active.address)} (your active wallet)` : "Solana wallet address"} spellCheck={false} autoComplete="off" className={`${INPUT} font-mono`} />
        </label>
        {rates.data?.receiver && !rates.data.receiver.ready && <OpenUsdc owner={wallet} deposit={rates.data.receiver.deposit} onOpened={rates.retry} />}
        <div className="mt-4 flex items-center justify-between gap-3">
          <span id="open-label" className="text-sm">
            <span className="block font-semibold">Customer chooses the amount</span>
            <span className="block text-muted">For tips and donations</span>
          </span>
          <Switch on={open} aria-labelledby="open-label" onChange={setOpen} />
        </div>
        {/* Side by side only where the money's full name fits next to the price ("IDR Indonesian rupiah"). */}
        <div className={`mt-4 grid grid-cols-1 gap-x-2 gap-y-4 sm:grid-cols-2 lg:grid-cols-1 ${open ? "hidden" : ""}`}>
          <label className={LABEL}>
            Price
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="12.50" className={`${INPUT} tabular-nums`} />
          </label>
          <label className={LABEL}>
            Money
            <select value={cur} onChange={(e) => setCur(e.target.value as CurrencyCode)} className={`${INPUT} pr-8`}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {open && (
          <label className={`${LABEL} mt-4`}>
            Money
            <select value={cur} onChange={(e) => setCur(e.target.value as CurrencyCode)} className={`${INPUT} pr-8`}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="mt-2 min-h-5 text-sm text-muted tabular-nums">
          {open ? `Customers type an amount in ${cur}.` : price > 0 ? `${money(price, cur)}${receive ? `, you receive about ${receive}` : ""}` : "Customers see the price in this money."}
        </p>
        <label className={`${LABEL} mt-3`}>
          What for <span className="font-normal text-muted">(optional)</span>
          <input value={item} onChange={(e) => setItem(e.target.value)} maxLength={60} placeholder="2 lattes" className={INPUT} />
        </label>
        <label className={`${LABEL} mt-3 ${open ? "hidden" : ""}`}>
          Split the bill
          <select value={people} onChange={(e) => setPeople(Number(e.target.value))} className={INPUT}>
            <option value={1}>No, one payment</option>
            {[2, 3, 4, 5, 6, 8, 10].map((n) => (
              <option key={n} value={n}>
                Between {n} people{price > 0 ? `, ${money(Math.ceil((price / n) * 100) / 100, cur)} each` : ""}
              </option>
            ))}
          </select>
        </label>
        {problem && <p role="alert" className="mt-3 text-sm font-semibold text-down">{problem}</p>}
        <button type="submit" className={`${BTN} mt-5 w-full bg-brand text-white`}>
          <QrIcon aria-hidden="true" className="size-4" /> {!open && people > 1 ? `Make ${people} payment links` : open ? "Make the tip link" : "Make the payment link"}
        </button>
        <p className="mt-4 text-sm text-muted tabular-nums">
          {rate ? `1 USDC = ${moneyPrice(rate, cur)}` : rates.failed ? "The rate is slow to load. Still trying." : "Loading the rate."}
          {rates.data?.at ? `, updated ${time(rates.data.at)}. ` : ". "}
          <PoweredBy />
        </p>
      </form>

      <div className="min-w-0 space-y-6">
        {group && <SplitCard links={group} current={current} onShow={setCurrent} />}
        {current ? <LinkCard link={current} known={known} onPaid={(p) => saved.update((list) => list.map((s) => (s.link.tag === current.tag && s.link.t === current.t ? { ...s, paid: p } : s)))} /> : <HowItWorks />}
        <SavedLinks saved={saved} current={current} onOpen={setCurrent} />
      </div>
    </div>
  );
}

/**
 * A shop wallet with no USDC account cannot take a swap, so the shop can open one here: the active wallet pays the small
 * refundable deposit, and the account belongs to the shop wallet.
 */
function OpenUsdc({ owner, deposit, onOpened }: { owner: string; deposit?: number; onOpened: () => void }) {
  const cost = deposit ? `${(deposit / 1e9).toLocaleString("en-US", { maximumSignificantDigits: 3 })} SOL` : "a small refundable deposit";
  const { active, vault, signAndSend } = useWallet();
  const receipt = useTxReceipt();
  const [step, setStep] = useState<{ name: "idle" | "working" } | { name: "error"; message: string }>({ name: "idle" });
  const locked = active?.kind === "local" && vault !== "open";

  async function open() {
    if (!active) return;
    setStep({ name: "working" });
    try {
      const hash = await post<{ blockhash: string }>("/api/blockhash", {});
      const tx = buildOpenTokenAccount(active.address, owner, USDC_MINT, TOKEN_PROGRAM, hash.blockhash);
      const dry = await post<{ ok: boolean | null; reason?: string }>("/api/simulate", { transaction: toBase64(tx) }).catch(() => ({ ok: null as boolean | null, reason: undefined }));
      if (dry.ok === false) throw new Error(`${dry.reason ?? "The network rejected this in a dry run."} Nothing was sent.`);
      const signature = await signAndSend(tx, active.id);
      const { outcome, answer } = await receipt.follow({
        kind: "open",
        doing: "Opening a USDC account for the shop wallet.",
        done: "The shop wallet can now take payments in any token, checked against the Solana network.",
        depositNote: "The new USDC account's deposit, paid by this wallet. It belongs to the shop wallet and comes back if the account is closed.",
        wallet: active.name,
        owner: active.address,
        signature,
        mints: [],
        lines: () => [{ label: "Opened for", value: shortAddress(owner), good: true }],
      });
      if (outcome === "failed") throw new Error(`${answer?.reason ?? "Solana rejected it."} Nothing changed.`);
      setStep({ name: "idle" });
      onOpened();
    } catch (e) {
      const message = e instanceof Error && e.message.length < 200 ? e.message : "";
      setStep({ name: "error", message: message || "The wallet did not sign. Nothing changed." });
    }
  }

  return (
    <div className="mt-2 rounded-xl bg-raised p-3 text-sm">
      <p className="text-caution">This wallet has no USDC account yet, so payments in other tokens cannot reach it. Customers paying with USDC still work, and that opens it.</p>
      {active && !locked ? (
        <button type="button" onClick={open} disabled={step.name === "working"} className="press mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-card px-4 font-semibold disabled:opacity-50">
          {step.name === "working" && <span aria-hidden="true" className="spinner" />}
          {step.name === "working" ? "Opening" : `Open its USDC account for ${cost} from ${active.name}`}
        </button>
      ) : (
        <p className="mt-1 text-muted">{active ? "Unlock your saved wallet on the Wallet page to open it from here." : `Connect a wallet to open it from here, for ${cost}.`}</p>
      )}
      {step.name === "error" && <p role="alert" className="mt-2 font-semibold text-down">{step.message}</p>}
      {receipt.view}
    </div>
  );
}

function HowItWorks() {
  const steps = [
    ["Set your price", "In your own money: euros, pounds, ringgit, naira, pesos, rupiah and more."],
    ["Show the QR code", "The customer scans it with their phone and picks any token they hold."],
    ["Get USDC", "Their token is swapped on the way. You receive exactly the price in USDC, and this page says when it lands."],
  ];
  return (
    <div className="rounded-card bg-card p-5">
      <h2 className="text-lg font-bold">How it works</h2>
      <ol className="mt-3 space-y-3">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised font-semibold tabular-nums">{i + 1}</span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted">Nothing is stored on a server. The link holds the request, and the payment is read from Solana.</p>
    </div>
  );
}

function LinkCard({ link, known, onPaid }: { link: PayLink; known?: Paid; onPaid: (p: Paid) => void }) {
  const url = checkoutUrl(link);
  const { paid, slow } = usePaymentStatus(link, known);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (paid && !known) onPaid(paid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid]);
  return (
    <section id="pay-link" className="scroll-mt-[calc(var(--top-bar)+36px)] rounded-card bg-card p-5" aria-label="Payment link">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-[220px_minmax(0,1fr)]">
        <QrCode text={url} label={`QR code to pay ${link.label}`} className="mx-auto max-w-[220px]" />
        <div className="min-w-0">
          <p className="text-sm text-muted">{link.label} asks for</p>
          <p className="font-display text-[28px] leading-tight font-bold tabular-nums">{priceOf(link)}</p>
          {link.item && <p className="mt-1 text-sm">For {link.item}</p>}
          <p className="mt-2 text-sm text-muted">
            Scan with a phone camera to open the checkout. The customer {isOpenAmount(link) ? `types the amount in ${link.cur} and ` : ""}picks any token they hold.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 [&>*]:flex-[1_1_auto] [&>*]:px-4 [&>*]:whitespace-nowrap">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(url).catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className={`${BTN} bg-raised`}
            >
              <Copy aria-hidden="true" className="size-4" /> {copied ? "Copied" : "Copy link"}
            </button>
            <a href={url} target="_blank" rel="noopener" className={`${BTN} bg-raised`}>
              <ExternalLink aria-hidden="true" className="size-4" /> Open checkout
            </a>
            <button
              type="button"
              onClick={() => {
                if (navigator.share) navigator.share({ title: `Pay ${link.label}`, url }).catch(() => undefined);
                else navigator.clipboard.writeText(url).catch(() => undefined);
              }}
              className={`${BTN} bg-raised`}
            >
              <Share2 aria-hidden="true" className="size-4" /> Share
            </button>
          </div>
          <a href={`/pay/poster?${payQuery(link)}`} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text underline underline-offset-2">
            <Printer aria-hidden="true" className="size-4" /> Print a QR poster for the counter
          </a>
        </div>
      </div>
      <div className="mt-5 rounded-[14px] border border-line p-4">
        {paid ? (
          <PaidCard paid={paid} link={link} />
        ) : (
          <div role="status">
            <p className="flex items-center gap-2 font-semibold">
              <span aria-hidden="true" className="live-dot" /> Waiting for payment.
            </p>
            <p className="mt-1 text-sm text-muted">{slow ? "Solana is slow to answer. Still checking." : "This updates by itself."}</p>
          </div>
        )}
      </div>
      <details className="group mt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-brand-text [&::-webkit-details-marker]:hidden">
          Paying from a wallet app (Phantom, Solflare)
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 grid grid-cols-1 items-center gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
          <QrCode text={solanaPayUrl(origin(), link, SOL_MINT)} label="Solana Pay QR code to pay with SOL" className="mx-auto max-w-[160px]" />
          <p className="text-sm text-muted">
            A Solana Pay code. Scanning it inside a wallet app pays with SOL straight away, swapped to USDC on the way. The customer still sees the price and signs in their own wallet.
          </p>
        </div>
      </details>
    </section>
  );
}

/** One row per person of a split bill, each watching its own payment. */
function SplitCard({ links, current, onShow }: { links: PayLink[]; current: PayLink | null; onShow: (l: PayLink) => void }) {
  return (
    <section className="rounded-card bg-card p-5" aria-labelledby="split-title">
      <h2 id="split-title" className="flex items-center gap-2 text-lg font-bold">
        <Users aria-hidden="true" className="size-[18px]" /> Split between {links.length}
      </h2>
      <p className="text-sm text-muted">Send each person their own link, or show their QR code. Each one is checked on its own.</p>
      <ul className="mt-2">
        {links.map((l, i) => <SplitRow key={l.tag} link={l} n={i + 1} shown={current?.tag === l.tag} onShow={() => onShow(l)} />)}
      </ul>
    </section>
  );
}

function SplitRow({ link, n, shown, onShow }: { link: PayLink; n: number; shown: boolean; onShow: () => void }) {
  const { paid } = usePaymentStatus(link);
  const [copied, setCopied] = useState(false);
  return (
    <li className="flex items-center gap-2 border-b border-line py-2.5 last:border-b-0">
      <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${paid ? "bg-up/15 text-up" : "bg-raised"}`}>
        {paid ? <Check aria-hidden="true" className="size-4" strokeWidth={2.6} /> : n}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold tabular-nums">Person {n}, {money(link.amount, link.cur)}</span>
        <span className={`block text-[13px] ${paid ? "text-up" : "text-muted"}`}>{paid ? `Paid ${usdcText(paid.usdc)}` : "Not paid yet"}</span>
      </span>
      <button type="button" onClick={async () => { await navigator.clipboard.writeText(checkoutUrl(link)).catch(() => undefined); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="press min-h-9 shrink-0 rounded-full bg-raised px-3 text-sm font-semibold">
        {copied ? "Copied" : "Copy link"}
      </button>
      <button type="button" disabled={shown} onClick={() => { onShow(); setTimeout(() => document.getElementById("pay-link")?.scrollIntoView({ behavior: "smooth" }), 50); }} className="press min-h-9 shrink-0 rounded-full bg-raised px-3 text-sm font-semibold disabled:opacity-50">
        {shown ? "Shown" : "QR"}
      </button>
    </li>
  );
}

function SavedLinks({ saved, current, onOpen }: { saved: ReturnType<typeof useStoredList<Saved>>; current: PayLink | null; onOpen: (l: PayLink) => void }) {
  if (!saved.ready) return <div className="skeleton h-24 rounded-card" aria-label="Loading your links" />;
  if (saved.list.length === 0) return null;
  return (
    <section className="rounded-card bg-card p-5" aria-labelledby="saved-links">
      <div className="flex items-center justify-between gap-3">
        <h2 id="saved-links" className="text-lg font-bold">Links made on this device</h2>
        <button type="button" onClick={() => saved.update(() => [])} className="press min-h-9 rounded-full bg-raised px-3 text-sm font-semibold">
          Clear list
        </button>
      </div>
      <ul className="mt-2">
        {saved.list.map((s) => {
          const on = current && current.tag === s.link.tag && current.t === s.link.t;
          return (
            <li key={`${s.link.t}-${s.link.tag}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold tabular-nums">
                  {priceOf(s.link)} <span className="font-normal text-muted">{s.link.label}{s.link.item ? `, ${s.link.item}` : ""}</span>
                </p>
                <p className="text-[13px] text-muted">
                  {new Date(s.link.t * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                  {s.paid ? <span className="font-semibold text-up">, paid {usdcText(s.paid.usdc)}</span> : ", not paid yet"}
                </p>
              </div>
              <button type="button" disabled={!!on} onClick={() => { onOpen(s.link); setTimeout(() => document.getElementById("pay-link")?.scrollIntoView({ behavior: "smooth" }), 50); }} className="press min-h-9 shrink-0 rounded-full bg-raised px-3 text-sm font-semibold disabled:opacity-50">
                {on ? "Shown" : "Show"}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type Holding = { address: string; symbol: string; name: string; image: string | null; amount: number; price: number | null; value: number | null };
type Quote = {
  usdc: string; rate: number; receiver: { address: string; ready: boolean };
  token: { address: string; symbol: string; decimals: number; price: number | null; liquidity: number | null };
  inAmount: string; maxIn: string; impactPct: number | null; spreadPct: number | null; route: string | null; check: PayCheck;
};

const amountText = (raw: string, decimals: number) => (Number(raw) / 10 ** decimals).toLocaleString("en-US", { maximumSignificantDigits: 6 });

/** The customer's page: the price in the shop's money, any token from their wallet, the live quote and the check, then pay. */
export function Checkout({ link: base }: { link: PayLink }) {
  const open = isOpenAmount(base);
  const [typed, setTyped] = useState("");
  const typedAmount = Number(typed.replace(",", "."));
  // A tip jar becomes a normal link once the customer types an amount; the tag stays the shop's.
  const link: PayLink = open ? { ...base, amount: typedAmount > 0 && typedAmount <= 1_000_000_000 ? Math.round(typedAmount * 100) / 100 : 0 } : base;
  const { entries, active, vault, signAndSend } = useWallet();
  const receipt = useTxReceipt();
  const rates = useLoad<Rates>(`/api/pay/rates?to=${link.to}`, 60_000);
  const holdings = useLoad<{ holdings: Holding[] }>(active ? `/api/portfolio?address=${active.address}` : null);
  const [picked, setToken] = useState<string | null>(null);
  const [step, setStep] = useState<{ name: "idle" | "paying" } | { name: "paid"; signature: string; time: number | null; symbol: string } | { name: "error"; message: string }>({ name: "idle" });
  const rate = rates.data?.rates[link.cur];
  const own = active && active.address === link.to;
  const locked = active?.kind === "local" && vault !== "open";

  const list = useMemo(() => {
    const rows = (holdings.data?.holdings ?? []).filter((h) => h.address === SOL_MINT || h.address === USDC_MINT || (h.value ?? 0) >= 0.5);
    const rank = (h: Holding) => (h.address === USDC_MINT ? 0 : h.address === SOL_MINT ? 1 : 2);
    return rows.sort((a, b) => rank(a) - rank(b) || (b.value ?? 0) - (a.value ?? 0));
  }, [holdings.data]);

  // A sensible first token: USDC when the wallet holds enough of it, else SOL, else the biggest holding.
  const first = useMemo(() => {
    if (list.length === 0 || !rate) return null;
    const usdc = list.find((h) => h.address === USDC_MINT && h.amount >= link.amount / rate);
    return usdc ? USDC_MINT : (list.find((h) => h.address === SOL_MINT)?.address ?? list[0].address);
  }, [list, rate, link.amount]);
  const token = picked ?? first;
  const quote = useLoad<Quote>(token && link.amount > 0 ? `/api/pay/quote?${payQuery(link)}&token=${token}` : null, 20_000);

  const chosen = list.find((h) => h.address === token) ?? null;
  const q = quote.data && quote.data.token.address === token ? quote.data : null;
  const holds = chosen ? chosen.amount : 0;
  const needMax = q ? Number(q.maxIn) / 10 ** q.token.decimals : 0;
  // SOL also pays the network fee and, for a swap, a small temporary account.
  const short = q && chosen ? holds < needMax + (token === SOL_MINT ? 0.003 : 0) : false;
  const canPay = !!q && !!active && !own && !locked && !short && q.check.level !== "stop" && step.name !== "paying";

  async function pay() {
    if (!active || !q || !chosen) return;
    setStep({ name: "paying" });
    try {
      const built = await post<{ transaction: string }>(`/api/pay/tx?${payQuery(link)}&token=${token}`, { account: active.address });
      const dry = await post<{ ok: boolean | null; reason?: string }>("/api/simulate", { transaction: built.transaction }).catch(() => ({ ok: null as boolean | null, reason: undefined }));
      if (dry.ok === false) throw new Error(`${dry.reason ?? "The network rejected this payment in a dry run."} Nothing was sent.`);
      const signature = await signAndSend(Uint8Array.from(atob(built.transaction), (c) => c.charCodeAt(0)), active.id);
      const price = money(link.amount, link.cur);
      const { outcome, answer } = await receipt.follow({
        kind: "pay",
        doing: `Paying ${price} to ${link.label}.`,
        done: `Paid ${price} to ${link.label}, checked against the Solana network.`,
        // USDC is a plain transfer, so a deposit there opened the shop's account. A swap only pays into a shop account that
        // exists, so a deposit there is the empty USDC account Jupiter opens in the payer's own wallet.
        depositNote:
          chosen.address === USDC_MINT
            ? "A new USDC account for the shop, paid by this wallet. It belongs to the shop."
            : "The swap opened an empty USDC account in your own wallet. It is yours: Reclaim on your profile gets this back.",
        wallet: active.name,
        owner: active.address,
        signature,
        mints: [chosen.address],
        lines: (a) => [
          { label: "You paid", value: movedAmount(a, chosen.address, q.token.decimals, q.token.symbol) ?? `${amountText(q.inAmount, q.token.decimals)} ${q.token.symbol}` },
          { label: `${link.label} got`, value: usdcText(q.usdc), good: true },
          { label: "Price", value: price },
        ],
      });
      if (outcome === "failed") throw new Error(`${answer?.reason ?? "Solana rejected the payment."} Nothing was paid.`);
      setStep({ name: "paid", signature, time: answer?.time ?? nowSeconds(), symbol: q.token.symbol });
    } catch (e) {
      const message = e instanceof Error && e.message.length < 200 ? e.message : "";
      setStep({ name: "error", message: message || "The wallet did not sign. Nothing was paid." });
    }
  }

  const head = (
    <div className="rounded-card bg-card p-5">
      <p className="flex items-center gap-2 text-sm text-muted">
        <Store aria-hidden="true" className="size-4" /> {open ? `Pay ${link.label} any amount` : `${link.label} asks you to pay`}
      </p>
      {open ? (
        <>
          <label className="mt-2 block text-sm font-semibold">
            Amount in {link.cur}
            <input value={typed} onChange={(e) => setTyped(e.target.value)} inputMode="decimal" placeholder="0" autoFocus className="mt-1 min-h-14 w-full rounded-[14px] border border-line bg-canvas px-4 font-display text-[28px] font-bold tabular-nums outline-none focus-visible:border-brand-text" />
          </label>
          {rate && (
            <div className="mt-2 flex flex-wrap gap-2" aria-label="Quick amounts">
              {quickAmounts(rate).map((v) => (
                <button key={v} type="button" onClick={() => setTyped(String(v))} aria-pressed={typedAmount === v} className={`press min-h-10 rounded-full px-4 text-sm font-semibold tabular-nums ${typedAmount === v ? "bg-brand text-white" : "bg-raised"}`}>
                  {money(v, link.cur)}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="mt-1 font-display text-[40px] leading-tight font-bold tabular-nums">{money(link.amount, link.cur)}</p>
      )}
      {link.item && <p className="mt-1">For {link.item}</p>}
      <p className="mt-2 text-sm text-muted tabular-nums">
        {rate && link.amount > 0 ? `They receive ${usdcText(usdcRaw(link.amount, rate, link.tag))} at 1 USDC = ${moneyPrice(rate, link.cur)}. ` : rate ? `1 USDC = ${moneyPrice(rate, link.cur)}. ` : "Loading the live rate. "}
        To {shortAddress(link.to)}. <PoweredBy />
      </p>
    </div>
  );

  if (step.name === "paid") {
    return (
      <div className="space-y-4">
        <div role="status" className="rounded-card bg-card p-6 text-center">
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-up/15 text-up">
            <Check aria-hidden="true" className="size-11" strokeWidth={2.6} />
          </span>
          <p className="mt-4 font-display text-[40px] leading-tight font-bold">Paid</p>
          <p className="mt-1 text-lg tabular-nums">
            {money(link.amount, link.cur)} to {link.label}
          </p>
          <p className="mt-1 text-sm text-muted">
            With {step.symbol}, confirmed on Solana at {time(step.time)}. Show this screen to the shop.
          </p>
          <a href={`https://solscan.io/tx/${step.signature}`} target="_blank" rel="noopener" className={`${BTN} mt-5 bg-raised`}>
            <ExternalLink aria-hidden="true" className="size-4" /> View on Solscan
          </a>
        </div>
        {receipt.view}
      </div>
    );
  }

  return (
    <div className={entries.length > 0 ? "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]" : "mx-auto grid max-w-[640px] grid-cols-1 gap-6"}>
      <div className="min-w-0 space-y-6">
        {head}
        {entries.length === 0 ? (
          <NoWallet link={link} />
        ) : (
          <section className="rounded-card bg-card p-5" aria-labelledby="pay-with">
            <h2 id="pay-with" className="flex items-center gap-2 text-lg font-bold">
              <Wallet aria-hidden="true" className="size-[18px]" /> Pay with
            </h2>
            <p className="text-sm text-muted">Tokens in {active?.name ?? "your wallet"}. Any of them works: it is swapped to USDC on the way.</p>
            {holdings.loading ? (
              <div className="mt-3 space-y-2" aria-label="Loading your tokens">
                {[0, 1, 2].map((i) => <div key={i} className="skeleton h-14 rounded-[14px]" />)}
              </div>
            ) : list.length === 0 ? (
              <p className="mt-3 rounded-[14px] bg-raised p-3 text-sm">This wallet holds no tokens yet. Add some SOL or USDC first, from your profile.</p>
            ) : (
              <ul className="mt-3 space-y-2" role="radiogroup" aria-label="Token to pay with">
                {list.map((h) => (
                  <li key={h.address}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={token === h.address}
                      onClick={() => { setToken(h.address); setStep({ name: "idle" }); }}
                      className={`press flex min-h-14 w-full items-center gap-3 rounded-[14px] border px-3 text-left ${token === h.address ? "border-brand-text bg-raised" : "border-line"}`}
                    >
                      <Logo image={h.image} letter={h.symbol.slice(0, 1)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{h.symbol}</span>
                        <span className="block truncate text-[13px] text-muted tabular-nums">{h.amount.toLocaleString("en-US", { maximumSignificantDigits: 6 })} held</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">{usd(h.value)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {entries.length > 0 && (
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-card bg-card p-5">
            <h2 className="text-lg font-bold">You pay</h2>
            {open && !(link.amount > 0) ? (
              <p className="mt-2 text-sm text-muted">Type the amount, then pick a token.</p>
            ) : !token ? (
              <p className="mt-2 text-sm text-muted">Pick a token on the left.</p>
            ) : !q ? (
              quote.failed && quote.message ? (
                <p className="mt-2 text-sm font-semibold text-down">{quote.message}</p>
              ) : (
                <div className="mt-2 space-y-2" aria-label="Loading the quote">
                  <div className="skeleton h-9 w-2/3 rounded-lg" />
                  <div className="skeleton h-16 rounded-lg" />
                </div>
              )
            ) : (
              <>
                <p className="mt-1 font-display text-[28px] leading-tight font-bold tabular-nums">
                  {amountText(q.inAmount, q.token.decimals)} {q.token.symbol}
                </p>
                <dl className="mt-3 space-y-1.5 text-sm">
                  {q.token.address !== USDC_MINT && (
                    <Row label="At most, with price room">{`${amountText(q.maxIn, q.token.decimals)} ${q.token.symbol}`}</Row>
                  )}
                  {q.spreadPct != null && q.token.address !== USDC_MINT && (
                    <Row label="Against the CoinGecko price">{Math.abs(q.spreadPct) < 0.05 ? "The same" : `${Math.abs(q.spreadPct).toFixed(2)}% ${q.spreadPct > 0 ? "more" : "less"}`}</Row>
                  )}
                  {q.token.price != null && <Row label={`${q.token.symbol} price`}>{usd(q.token.price)}</Row>}
                  {q.token.address !== USDC_MINT && <Row label="Money in its pools">{usdCompact(q.token.liquidity)}</Row>}
                  {q.token.address !== USDC_MINT && exitLevel(q.token.liquidity) && <Row label="Exit">{exitLevel(q.token.liquidity)!.label}</Row>}
                  {q.route && <Row label="Route">{q.route}</Row>}
                </dl>
                <Verdict check={q.check} />
              </>
            )}
            {own && <p className="mt-3 text-sm font-semibold text-down">This is the shop&apos;s own wallet. Switch to another wallet to pay.</p>}
            {locked && (
              <p className="mt-3 rounded-xl bg-raised p-3 text-sm">
                Your saved wallet is locked. <Link href="/profile#wallets" className="font-semibold text-brand-text underline underline-offset-2">Unlock it on the Wallet page</Link>, then come back.
              </p>
            )}
            {short && q && <p className="mt-3 text-sm font-semibold text-down">You hold {holds.toLocaleString("en-US", { maximumSignificantDigits: 6 })} {q.token.symbol}. This payment needs up to {needMax.toLocaleString("en-US", { maximumSignificantDigits: 6 })}{token === SOL_MINT ? " plus the network fee" : ""}. Pick another token.</p>}
            {step.name === "error" && <p role="alert" className="mt-3 text-sm font-semibold text-down">{step.message}</p>}
            <button type="button" disabled={!canPay} onClick={pay} className={`${BTN} mt-4 w-full bg-brand text-white disabled:opacity-50`}>
              {step.name === "paying" && <span aria-hidden="true" className="spinner" />}
              {step.name === "paying" ? "Paying" : q?.check.level === "stop" ? "Pick another token" : `Pay ${money(link.amount, link.cur)}${q ? ` with ${q.token.symbol}` : ""}`}
            </button>
            <p className="mt-3 text-[13px] text-muted">A dry run checks the payment before your wallet asks you to sign. The shop receives exactly the USDC shown, never less.</p>
          </div>
        </aside>
      )}
      {receipt.view}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

function NoWallet({ link }: { link: PayLink }) {
  const site = useOrigin();
  const url = site ? solanaPayUrl(site, link, SOL_MINT) : "";
  return (
    <section className="rounded-card bg-card p-5" aria-labelledby="no-wallet">
      <h2 id="no-wallet" className="text-lg font-bold">Connect a wallet to pay</h2>
      <p className="mt-1 text-sm text-muted">Connect Phantom, Solflare or Backpack, or create a wallet in Zolvy. Then pick any token you hold.</p>
      <Link href="/profile" className={`${BTN} mt-4 w-full bg-brand text-white sm:w-auto`}>
        <Wallet aria-hidden="true" className="size-4" /> Connect or create a wallet
      </Link>
      <div className="mt-5 grid grid-cols-1 items-center gap-4 border-t border-line pt-5 sm:grid-cols-[160px_minmax(0,1fr)]">
        {url ? <QrCode text={url} label="Solana Pay QR code to pay with SOL" className="mx-auto max-w-[160px]" /> : <div className="skeleton mx-auto aspect-square w-full max-w-[160px] rounded-2xl" />}
        <div>
          <p className="font-semibold">Or pay from a wallet app</p>
          <p className="mt-1 text-sm text-muted">Scan this inside Phantom or Solflare to pay with SOL, swapped to USDC on the way.</p>
          <a href={url || undefined} className={`${BTN} mt-3 bg-raised`}>Open in a wallet app</a>
        </div>
      </div>
    </section>
  );
}
