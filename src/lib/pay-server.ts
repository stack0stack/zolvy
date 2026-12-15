import "server-only";
import { cacheLife } from "next/cache";
import { cg, num, plain } from "./coingecko";
import { associatedTokenAddress, buildTokenTransfer, toBase64 } from "./keys";
import { steadyFetch } from "./net";
import { CURRENCY_CODES, judgePay, TOKEN_PROGRAM, USDC_MINT, usdcRaw, type CurrencyCode, type PayCheck, type PayLink } from "./pay";
import { rpc } from "./rpc";

const JUPITER = process.env.JUPITER_API_URL ?? "https://lite-api.jup.ag/swap/v1";

/**
 * How much of each money one USDC is worth right now, its 24 hour move, and one SOL in each money (for network fees),
 * from CoinGecko's simple price across currencies.
 */
export async function getUsdcRates(): Promise<{ rates: Partial<Record<CurrencyCode, number>>; changes: Partial<Record<CurrencyCode, number>>; sol: Partial<Record<CurrencyCode, number>>; at: number | null }> {
  "use cache";
  cacheLife("market");
  const list = CURRENCY_CODES.map((c) => c.toLowerCase()).join(",");
  const data = await cg<Record<string, Record<string, number>>>(`/simple/price?ids=usd-coin,solana&vs_currencies=${list}&include_24hr_change=true&include_last_updated_at=true`);
  const row = data["usd-coin"] ?? {};
  const solRow = data.solana ?? {};
  const rates: Partial<Record<CurrencyCode, number>> = {};
  const changes: Partial<Record<CurrencyCode, number>> = {};
  const sol: Partial<Record<CurrencyCode, number>> = {};
  for (const code of CURRENCY_CODES) {
    const k = code.toLowerCase();
    if (typeof row[k] === "number" && row[k] > 0) rates[code] = row[k];
    if (typeof row[`${k}_24h_change`] === "number") changes[code] = row[`${k}_24h_change`];
    if (typeof solRow[k] === "number" && solRow[k] > 0) sol[code] = solRow[k];
  }
  return { rates, changes, sol, at: typeof row.last_updated_at === "number" ? row.last_updated_at : null };
}

/**
 * The shop's USDC account, and whether it exists yet. A swap can only pay into an account that exists. When it does not,
 * the deposit that opening it takes, in lamports, read from Solana (a token account is 165 bytes).
 */
export async function receiverAccount(owner: string): Promise<{ address: string; ready: boolean; deposit?: number }> {
  const address = associatedTokenAddress(owner, USDC_MINT, TOKEN_PROGRAM);
  const info = await rpc<{ value: unknown | null }>("getAccountInfo", [address, { encoding: "base64", commitment: "confirmed" }]);
  if (info.value != null) return { address, ready: true };
  const deposit = await rpc<number>("getMinimumBalanceForRentExemption", [165]).catch(() => undefined);
  return { address, ready: false, deposit };
}

type JupQuote = { inAmount: string; outAmount: string; otherAmountThreshold: string; priceImpactPct: string; routePlan?: { swapInfo?: { label?: string } }[] };

async function exactOut(token: string, raw: bigint): Promise<JupQuote | null> {
  const res = await steadyFetch(`${JUPITER}/quote?inputMint=${token}&outputMint=${USDC_MINT}&amount=${raw}&swapMode=ExactOut&slippageBps=50`);
  if (!res.ok) return null;
  const json = (await res.json()) as JupQuote;
  return json.inAmount ? json : null;
}

type TokenInfo = { symbol: string; decimals: number; price: number | null; liquidity: number | null };

async function tokenInfo(token: string): Promise<TokenInfo | null> {
  type Raw = { data?: { attributes?: { symbol?: string; decimals?: number; price_usd?: string | null; total_reserve_in_usd?: string | null } } };
  const data = await cg<Raw>(`/onchain/networks/solana/tokens/${token}`).catch(() => null);
  const a = data?.data?.attributes;
  if (!a || typeof a.decimals !== "number") return null;
  return { symbol: plain(a.symbol ?? "token"), decimals: a.decimals, price: num(a.price_usd), liquidity: num(a.total_reserve_in_usd) };
}

export type PayQuote = {
  /** USDC the shop receives, in its smallest unit, as text */
  usdc: string;
  /** Money per USDC used for this quote */
  rate: number;
  receiver: { address: string; ready: boolean };
  token: { address: string; symbol: string; decimals: number; price: number | null; liquidity: number | null };
  /** The token amount the swap expects to take, and the most it may take with slippage room, as text in the smallest unit */
  inAmount: string;
  maxIn: string;
  impactPct: number | null;
  /** How far the swap's price is above CoinGecko's onchain price, in percent */
  spreadPct: number | null;
  route: string | null;
  check: PayCheck;
};

export class PayError extends Error {
  constructor(message: string, readonly status = 422) {
    super(message);
  }
}

/** Prices a payment in one token: the live rate, the swap that delivers exactly the USDC asked for, and the liquidity check. */
export async function quotePay(link: PayLink, token: string): Promise<PayQuote> {
  if (!(link.amount > 0)) throw new PayError("Enter the amount to pay first.", 400);
  const { rates } = await getUsdcRates();
  const rate = rates[link.cur];
  if (!rate) throw new PayError(`CoinGecko has no rate for ${link.cur} right now. Try again in a minute.`, 502);
  const usdc = usdcRaw(link.amount, rate, link.tag);
  const usdNeeded = Number(usdc) / 1e6;
  const [receiver, info] = await Promise.all([receiverAccount(link.to), tokenInfo(token)]);
  if (!info) throw new PayError("CoinGecko does not know this token on Solana. Pick another.", 404);
  if (token === USDC_MINT) {
    return {
      usdc: usdc.toString(), rate, receiver, token: { address: token, ...info }, inAmount: usdc.toString(), maxIn: usdc.toString(),
      impactPct: 0, spreadPct: 0, route: "Direct USDC transfer", check: { level: "good", words: "USDC goes straight to the shop. No swap needed." },
    };
  }
  if (!receiver.ready) throw new PayError("The shop's wallet has no USDC account yet, so a swap cannot pay into it. Pay with USDC, which opens one, or ask the shop to receive any USDC once.");
  const quote = await exactOut(token, usdc);
  if (!quote) throw new PayError(`No swap route from ${info.symbol} to USDC right now. Pick another token.`);
  const impactPct = num(quote.priceImpactPct);
  const tokensIn = Number(quote.inAmount) / 10 ** info.decimals;
  // What the swap costs above CoinGecko's onchain price: the pools' fee and price impact.
  const spreadPct = info.price && usdNeeded > 0 ? ((tokensIn * info.price) / usdNeeded - 1) * 100 : null;
  return {
    usdc: usdc.toString(), rate, receiver, token: { address: token, ...info }, inAmount: quote.inAmount, maxIn: quote.otherAmountThreshold,
    impactPct: impactPct != null ? impactPct * 100 : null, spreadPct, route: quote.routePlan?.map((r) => r.swapInfo?.label).filter(Boolean).join(" then ") || null,
    check: judgePay(info.liquidity, impactPct != null ? impactPct * 100 : null, usdNeeded),
  };
}

/**
 * The transaction the customer signs. USDC is a plain transfer that also opens the shop's USDC account if needed. Any
 * other token is a Jupiter swap that delivers exactly the USDC asked for straight into the shop's USDC account.
 */
export async function buildPay(link: PayLink, token: string, payer: string): Promise<{ transaction: string; usdc: string; symbol: string }> {
  if (payer === link.to) throw new PayError("This wallet is the shop's own wallet. Pay from another wallet.", 400);
  const q = await quotePay(link, token);
  if (q.check.level === "stop") throw new PayError(q.check.words);
  if (token === USDC_MINT) {
    type Account = { pubkey: string; account: { data: { parsed: { info: { tokenAmount: { amount: string } } } } } };
    const [accounts, hash] = await Promise.all([
      rpc<{ value: Account[] }>("getTokenAccountsByOwner", [payer, { mint: USDC_MINT }, { encoding: "jsonParsed", commitment: "confirmed" }]),
      rpc<{ value: { blockhash: string } }>("getLatestBlockhash", [{ commitment: "confirmed" }]),
    ]);
    const best = accounts.value.map((a) => ({ source: a.pubkey, raw: BigInt(a.account.data.parsed.info.tokenAmount.amount) })).sort((a, b) => (b.raw > a.raw ? 1 : -1))[0];
    if (!best || best.raw < BigInt(q.usdc)) throw new PayError("This wallet holds less USDC than the price. Pick another token.");
    const tx = buildTokenTransfer({ owner: payer, source: best.source, to: link.to, mint: USDC_MINT, tokenProgram: TOKEN_PROGRAM, amount: BigInt(q.usdc), decimals: 6, blockhash: hash.value.blockhash });
    return { transaction: toBase64(tx), usdc: q.usdc, symbol: "USDC" };
  }
  const quote = await exactOut(token, BigInt(q.usdc));
  if (!quote) throw new PayError("The swap route closed. Try again.");
  const res = await steadyFetch(`${JUPITER}/swap`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ quoteResponse: quote, userPublicKey: payer, destinationTokenAccount: q.receiver.address, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true }),
  });
  const json = (await res.json().catch(() => ({}))) as { swapTransaction?: string };
  if (!res.ok || !json.swapTransaction) throw new PayError("Jupiter could not build this payment. Try again or pick another token.", 502);
  return { transaction: json.swapTransaction, usdc: q.usdc, symbol: q.token.symbol };
}

export type FoundPayment = { signature: string; usdc: string; from: string; time: number | null };

type SigInfo = { signature: string; blockTime: number | null; err: unknown };
type ParsedTx = {
  blockTime: number | null;
  meta: { err: unknown; preTokenBalances?: Bal[]; postTokenBalances?: Bal[] } | null;
  transaction: { message: { accountKeys: ({ pubkey: string } | string)[] } };
};
type Bal = { mint: string; owner?: string; uiTokenAmount: { amount: string } };

/** USDC each signature brought into a shop's wallet. Kept across calls, so a shop page that keeps asking reads each transaction once. */
const seen = new Map<string, { delta: bigint; from: string; time: number | null }>();

/**
 * Looks for the link's payment among the newest transactions of the shop's USDC account: one made after the link,
 * that raised the shop's USDC by an amount whose four digits below one cent are the link's tag.
 */
export async function findPayment(link: PayLink): Promise<FoundPayment | null> {
  const receiver = await receiverAccount(link.to);
  if (!receiver.ready) return null;
  const sigs = await rpc<SigInfo[]>("getSignaturesForAddress", [receiver.address, { limit: 25, commitment: "confirmed" }]);
  const fresh = sigs.filter((s) => !s.err && (s.blockTime == null || s.blockTime >= link.t - 120)).slice(0, 12);
  // Read the transactions not seen before all at once (the RPC gate keeps it to a few at a time), then match newest first.
  await Promise.all(
    fresh
      .filter((s) => !seen.has(s.signature))
      .map(async (s) => {
        const tx = await rpc<ParsedTx | null>("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]).catch(() => null);
        if (!tx?.meta || tx.meta.err) return;
        const sum = (list: Bal[] | undefined) => (list ?? []).filter((b) => b.mint === USDC_MINT && b.owner === link.to).reduce((a, b) => a + BigInt(b.uiTokenAmount.amount), BigInt(0));
        const first = tx.transaction.message.accountKeys[0];
        if (seen.size > 5000) seen.clear();
        seen.set(s.signature, { delta: sum(tx.meta.postTokenBalances) - sum(tx.meta.preTokenBalances), from: typeof first === "string" ? first : first.pubkey, time: tx.blockTime });
      }),
  );
  for (const s of fresh) {
    const hit = seen.get(s.signature);
    if (hit && hit.delta > BigInt(0) && hit.delta % BigInt(10_000) === BigInt(link.tag)) return { signature: s.signature, usdc: hit.delta.toString(), from: hit.from, time: hit.time };
  }
  return null;
}

