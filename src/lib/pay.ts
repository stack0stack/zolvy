/**
 * Pay with any token: a shop asks for a price in its own money, the customer pays with any Solana token they hold, and the
 * shop receives USDC. This file is shared by the server and the browser: the money list, the payment link and the amount.
 */
import { isAddress } from "./address";

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

/** Money a shop can price in. The first seven are the ones the track names; the rest are common where Solana is used. */
export const CURRENCIES = [
  { code: "EUR", name: "Euro", locale: "en-IE" },
  { code: "GBP", name: "British pound", locale: "en-GB" },
  { code: "CAD", name: "Canadian dollar", locale: "en-US" },
  { code: "AUD", name: "Australian dollar", locale: "en-US" },
  { code: "MYR", name: "Malaysian ringgit", locale: "ms-MY" },
  { code: "NGN", name: "Nigerian naira", locale: "en-NG" },
  { code: "PHP", name: "Philippine peso", locale: "en-PH" },
  { code: "USD", name: "US dollar", locale: "en-US" },
  { code: "IDR", name: "Indonesian rupiah", locale: "id-ID" },
  { code: "SGD", name: "Singapore dollar", locale: "en-US" },
  { code: "INR", name: "Indian rupee", locale: "en-IN" },
  { code: "JPY", name: "Japanese yen", locale: "en-US" },
  { code: "BRL", name: "Brazilian real", locale: "pt-BR" },
  { code: "MXN", name: "Mexican peso", locale: "en-US" },
  { code: "THB", name: "Thai baht", locale: "th-TH" },
  { code: "VND", name: "Vietnamese dong", locale: "vi-VN" },
  { code: "ZAR", name: "South African rand", locale: "en-ZA" },
  { code: "TRY", name: "Turkish lira", locale: "tr-TR" },
  { code: "KRW", name: "South Korean won", locale: "ko-KR" },
  { code: "CHF", name: "Swiss franc", locale: "de-CH" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];
export const CURRENCY_CODES = CURRENCIES.map((c) => c.code) as CurrencyCode[];

export function isCurrency(code: string | null | undefined): code is CurrencyCode {
  return !!code && (CURRENCY_CODES as string[]).includes(code);
}

/** A price written the way people who use that money write it, such as Rp 12.500 or RM 12.50. */
export function money(amount: number, code: string): string {
  const c = CURRENCIES.find((x) => x.code === code);
  try {
    return new Intl.NumberFormat(c?.locale ?? "en-US", { style: "currency", currency: code, maximumFractionDigits: code === "IDR" || code === "VND" || code === "JPY" || code === "KRW" ? 0 : 2 }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${code}`;
  }
}

/** A token price in a money: like money(), but keeps four significant digits for prices under one unit. */
export function moneyPrice(amount: number, code: string): string {
  if (Math.abs(amount) >= 1) return money(amount, code);
  const c = CURRENCIES.find((x) => x.code === code);
  try {
    return new Intl.NumberFormat(c?.locale ?? "en-US", { style: "currency", currency: code, maximumSignificantDigits: 4 }).format(amount);
  } catch {
    return `${amount.toPrecision(4)} ${code}`;
  }
}

/** One payment request. It lives entirely in the link, so nothing is stored on a server. */
export type PayLink = {
  /** The shop's wallet. USDC lands in its USDC account. */
  to: string;
  /** The price in the shop's own money */
  amount: number;
  cur: CurrencyCode;
  /** Shop name shown to the customer */
  label: string;
  /** What the payment is for, optional */
  item: string;
  /**
   * A number from 1 to 9999 put in the last four digits of the USDC amount (below one cent). The shop's page finds the
   * payment by it, so no reference account or server record is needed.
   */
  tag: number;
  /** When the link was made, in seconds. Payments older than this are not matched. */
  t: number;
};

const MAX_AMOUNT = 1_000_000_000;

export function readPayLink(get: (key: string) => string | null | undefined): PayLink | null {
  const to = get("to");
  const amount = Number(get("amount"));
  const cur = (get("cur") ?? "").toUpperCase();
  const tag = Number(get("tag"));
  const t = Number(get("t"));
  if (!isAddress(to) || !isCurrency(cur)) return null;
  // Zero means the customer chooses the amount (a tip jar, a donation).
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) return null;
  if (!Number.isInteger(tag) || tag < 1 || tag > 9999 || !Number.isInteger(t) || t < 1_700_000_000) return null;
  const clean = (v: string | null | undefined, max: number) => (v ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);
  return { to, amount, cur, label: clean(get("label"), 40) || "A shop", item: clean(get("item"), 60), tag, t };
}

/** True for a link where the customer types the amount: tips and donations. */
export const isOpenAmount = (link: PayLink) => link.amount === 0;

/** Round amounts near 1, 2, 5 and 10 US dollars in a money, for quick picks on a tip jar: EUR 1, 2, 5, 10 or Rp 20.000, 50.000. */
export function quickAmounts(fiatPerUsd: number): number[] {
  const nice = (v: number) => {
    const p = 10 ** Math.floor(Math.log10(v));
    const steps = [1, 2, 5, 10].map((s) => s * p);
    return steps.reduce((best, s) => (Math.abs(Math.log(s / v)) < Math.abs(Math.log(best / v)) ? s : best), steps[0]);
  };
  return [...new Set([1, 2, 5, 10].map((usd) => nice(usd * fiatPerUsd)))];
}

export function payQuery(link: PayLink): string {
  const q = new URLSearchParams({ to: link.to, amount: String(link.amount), cur: link.cur, label: link.label, tag: String(link.tag), t: String(link.t) });
  if (link.item) q.set("item", link.item);
  return q.toString();
}

export function newTag(): number {
  const n = new Uint16Array(1);
  crypto.getRandomValues(n);
  return 1 + (n[0] % 9999);
}

/**
 * The USDC to send, in its smallest unit (6 decimals): the price turned into whole cents at the live rate, with the
 * link's tag in the four digits below one cent. 12.50 EUR at 0.9273 EUR per USDC with tag 4821 is 13.484821 USDC.
 */
export function usdcRaw(amount: number, fiatPerUsdc: number, tag: number): bigint {
  const cents = Math.ceil((amount / fiatPerUsdc) * 100 - 1e-9);
  return BigInt(Math.max(cents, 1)) * BigInt(10_000) + BigInt(tag);
}

export function usdcText(raw: bigint | string | number): string {
  const n = Number(raw) / 1e6;
  return `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC`;
}

/** The payment request as a Solana Pay link a wallet app can scan: the wallet asks Zolvy for the transaction. */
export function solanaPayUrl(site: string, link: PayLink, token: string): string {
  return `solana:${encodeURIComponent(`${site}/api/pay/tx?${payQuery(link)}&token=${token}`)}`;
}

/** Verdict on paying with a token, from its pool money and the swap's price impact. */
export type PayCheck = { level: "good" | "caution" | "stop"; words: string };

export function judgePay(liquidityUsd: number | null, impactPct: number | null, usdNeeded: number): PayCheck {
  if (liquidityUsd != null && liquidityUsd < 5_000) return { level: "stop", words: "This token has under $5,000 in its pools. Paying with it would move its price. Pick another token." };
  if (impactPct != null && impactPct > 5) return { level: "stop", words: `Swapping this much would move the price ${impactPct.toFixed(1)}%. Pick a token with more pool money.` };
  if (liquidityUsd != null && usdNeeded > liquidityUsd * 0.02) return { level: "stop", words: "This payment is large next to the token's pool money. Pick another token." };
  if ((impactPct != null && impactPct > 1) || (liquidityUsd != null && liquidityUsd < 50_000)) {
    return { level: "caution", words: "Thin pools: this swap moves the price a little. It still works, but USDC or SOL costs less." };
  }
  return { level: "good", words: "Enough pool money to swap this without moving the price." };
}
