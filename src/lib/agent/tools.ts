import "server-only";
import { isAddress, SOL_MINT } from "@/lib/address";
import { runChecks, sellable, type Verdict } from "@/lib/checks";
import { getFiatRates, getMood, getSolPrice } from "@/lib/coingecko";
import { exitLevel } from "@/lib/exit";
import { getCoinDetail, getCoins, getGlobal, movers, suggest, type Suggestion } from "@/lib/markets";
import { steadyFetch } from "@/lib/net";
import { getToken, type TokenDetail } from "@/lib/onchain";
import { getTrendingChecks } from "@/lib/samples";
import { getPnlCalendar, getWalletReport } from "@/lib/traders";

/*
 * The tools Ask Zolvy's agent can call. Each one reads the same CoinGecko data and runs the same
 * checks as the rest of the app, and answers two ways: a short JSON for the model (kept small,
 * since every token counts against the model's per minute allowance) and cards for the screen.
 */

export type TokenCardData = {
  kind: "token"; address: string; symbol: string; name: string; image: string | null; price: number | null; change24h: number | null;
  liquidity: number | null; exit: string | null; verdict: Pick<Verdict, "level" | "label" | "score" | "band">;
};
export type WalletCardData = { kind: "wallet"; address: string; valueUsd: number | null; realizedUsd: number | null; unrealizedUsd: number | null; weekUsd: number | null };
export type QuoteCardData = { kind: "quote"; address: string; symbol: string; usd: number; tokens: number; impactPct: number | null };
export type Card = TokenCardData | WalletCardData | QuoteCardData;

export type ToolResult = { data: unknown; cards?: Card[] };
type Tool = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  /** What the reader sees while it runs */
  step: (args: Record<string, unknown>) => string;
  run: (args: Record<string, unknown>, ctx: { wallet: string | null }) => Promise<ToolResult>;
};

const round = (v: number | null | undefined, digits = 2) => (v == null || !Number.isFinite(v) ? null : Number(v.toFixed(digits)));
/** Prices of small tokens need more digits than dollars do. */
const price = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? null : Number(v.toPrecision(4)));
const text = (v: unknown, max = 80) => String(v ?? "").trim().slice(0, max);
/** "5 hours", "3 days", "about 8 months", the way a person says it. */
const ageWords = (hours: number | null) =>
  hours == null ? null : hours < 48 ? `${Math.max(1, Math.round(hours))} hours` : hours < 24 * 60 ? `${Math.round(hours / 24)} days` : `about ${Math.round(hours / 24 / 30)} months`;

type TokenHit = Extract<Suggestion, { kind: "token" }>;
type CoinHit = Extract<Suggestion, { kind: "coin" }>;
const isToken = (s: Suggestion): s is TokenHit => s.kind === "token";
const isCoin = (s: Suggestion): s is CoinHit => s.kind === "coin";

/**
 * A token from an address, a symbol or a name. Many tokens copy a famous name, so a coin that
 * CoinGecko lists under that name and that lives on Solana wins (that is the real one). Without
 * one, the token with the most money in its pools is taken. How many others share the symbol is
 * reported either way, so the answer can tell the reader to compare the address.
 */
async function resolveToken(query: string): Promise<{ token: TokenDetail | null; sameSymbol: number; tried: string }> {
  const q = query.trim();
  if (isAddress(String(q))) return { token: await getToken(q).catch(() => null), sameSymbol: 0, tried: q };
  const needle = q.replace(/^\$/, "").toLowerCase();
  const found = await suggest(needle.slice(0, 40)).catch((): Suggestion[] => []);
  const tokens = found.filter(isToken);
  const exact = tokens.filter((t) => t.symbol.toLowerCase() === needle || t.name.toLowerCase() === needle);
  const coin = found.filter(isCoin).find((c) => c.symbol.toLowerCase() === needle || c.name.toLowerCase() === needle || c.id === needle);
  if (coin) {
    const detail = await getCoinDetail(coin.id).catch(() => null);
    if (detail?.solanaAddress) {
      const address = detail.solanaAddress;
      return { token: await getToken(address).catch(() => null), sameSymbol: exact.filter((t) => t.address !== address).length, tried: q };
    }
  }
  const pool = exact.length ? exact : tokens;
  const best = [...pool].sort((a, b) => (b.liquidity ?? 0) - (a.liquidity ?? 0))[0];
  if (best) return { token: await getToken(best.address).catch(() => null), sameSymbol: Math.max(0, exact.length - 1), tried: q };
  return { token: null, sameSymbol: 0, tried: q };
}

function tokenCard(token: TokenDetail, verdict: Verdict): TokenCardData {
  const money = sellable(token);
  return {
    kind: "token", address: token.address, symbol: token.symbol, name: token.name, image: token.image, price: token.price,
    change24h: token.pool?.change.h24 ?? null, liquidity: money, exit: exitLevel(money)?.label ?? null,
    verdict: { level: verdict.level, label: verdict.label, score: verdict.score, band: verdict.band },
  };
}

const findToken: Tool = {
  name: "find_token",
  description: "Search Solana tokens and coins by name or symbol. Use it when the reader names something vaguely or asks which token is which. For a safety question, call check_token with the name instead.",
  parameters: { type: "object", properties: { query: { type: "string", description: "A name or symbol, like bonk or jupiter" } }, required: ["query"] },
  step: (a) => `Searching for "${text(a.query, 30)}"`,
  async run(a) {
    const needle = text(a.query, 40).replace(/^\$/, "").toLowerCase();
    const found = await suggest(needle);
    const coin = found.filter(isCoin).find((c) => c.symbol.toLowerCase() === needle || c.name.toLowerCase() === needle || c.id === needle);
    const official = coin ? (await getCoinDetail(coin.id).catch(() => null))?.solanaAddress ?? null : null;
    const tokens = found
      .filter(isToken)
      .sort((x, y) => (x.address === official ? -1 : y.address === official ? 1 : (y.liquidity ?? 0) - (x.liquidity ?? 0)))
      .slice(0, 5)
      .map((t) => ({ address: t.address, symbol: t.symbol, name: t.name, priceUsd: price(t.price), poolMoneyUsd: round(t.liquidity, 0), listedOnCoinGecko: t.address === official || undefined }));
    const coins = found.filter(isCoin).slice(0, 3).map((c) => ({ id: c.id, symbol: c.symbol, name: c.name, rank: c.rank }));
    return {
      data: {
        officialSolanaAddress: official ?? undefined, solanaTokens: tokens, coins,
        note: "Several tokens can share a name. The address CoinGecko lists for the coin is the real one; without it, the one with the most pool money usually is. Check that address with check_token.",
      },
    };
  },
};

const checkToken: Tool = {
  name: "check_token",
  description: "Run Zolvy's 19 safety checks on one Solana token and get its answer (Clear, Slow down or Walk away), risk score, how easy it is to sell, and the problems found. Takes an address, a symbol or a name.",
  parameters: { type: "object", properties: { token: { type: "string", description: "Token address, symbol or name" } }, required: ["token"] },
  step: (a) => `Running the checks on ${isAddress(text(a.token, 44)) ? "that address" : text(a.token, 24)}`,
  async run(a) {
    const { token, sameSymbol, tried } = await resolveToken(text(a.token, 60));
    if (!token) return { data: { found: false, asked: tried, note: "CoinGecko has no Solana token for this. It may be misspelled, too new to have a pool, or not on Solana.", rule: "It was not checked, so do not call it Clear, Slow down or Walk away. Say it was not found and ask for the exact address." } };
    const { checks, verdict } = runChecks(token);
    const pick = (status: "bad" | "warn") => checks.filter((c) => c.status === status).sort((x, y) => y.points - x.points).slice(0, 4).map((c) => `${c.title}: ${c.text}`);
    const money = sellable(token);
    return {
      data: {
        found: true, address: token.address, symbol: token.symbol, name: token.name, priceUsd: price(token.price),
        change24hPct: round(token.pool?.change.h24 ?? null, 1), marketCapUsd: round(token.marketCap ?? token.fdv, 0), poolMoneyUsd: round(money, 0),
        sellingAgain: exitLevel(money)?.label ?? "No data", poolAge: ageWords(token.pool?.ageHours ?? null), holders: token.info?.holderCount ?? null,
        answer: verdict.label, riskScore: verdict.score, riskBand: verdict.band, summary: verdict.summary,
        problems: pick("bad"), lookTwice: pick("warn"), checksWithData: `${verdict.counted} of ${verdict.total}`,
        launchpad: token.launchpad ? (token.launchpad.completed ? "graduated from its launchpad" : `still on its launchpad curve, ${Math.round(token.launchpad.pct ?? 0)}% full`) : null,
        otherTokensWithThisSymbol: sameSymbol || undefined,
      },
      cards: [tokenCard(token, verdict)],
    };
  },
};

const walletReport: Tool = {
  name: "wallet_report",
  description: "A wallet's worth in dollars, its realised and open profit, how its last 7 days went, and its biggest holdings. Use the reader's own wallet when they say 'my wallet'.",
  parameters: { type: "object", properties: { address: { type: "string", description: "A Solana wallet address. Leave empty for the reader's own wallet." } } },
  step: () => "Reading the wallet",
  async run(a, ctx) {
    const address = isAddress(text(a.address, 44)) ? text(a.address, 44) : ctx.wallet;
    if (!address) return { data: { error: "No wallet address. The reader has not added a wallet in Zolvy, so ask them to add one in Wallet or to paste an address." } };
    const [report, calendar] = await Promise.all([getWalletReport(address), getPnlCalendar(address).catch(() => null)]);
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    const week = calendar?.days.filter((d) => d.date >= since) ?? [];
    const weekUsd = week.length ? week.reduce((s, d) => s + d.realizedUsd, 0) : null;
    return {
      data: {
        address, isTheReadersOwn: address === ctx.wallet, empty: report.empty, worthUsd: round(report.valueUsd, 0),
        realisedProfitUsd: round(report.realizedUsd, 0), openProfitUsd: round(report.unrealizedUsd, 0), tokensTraded: report.tokensTraded,
        soldWithProfitPct: round(report.winRate, 0), heldInHardToSellTokensPct: round(report.hardToSellPct, 0),
        last7Days: { realisedProfitUsd: round(weekUsd, 0), buys: week.reduce((s, d) => s + d.buys, 0), sells: week.reduce((s, d) => s + d.sells, 0), activeDays: week.length },
        biggestHoldings: report.holdings.slice(0, 5).map((h) => ({ symbol: h.symbol, worthUsd: round(h.valueUsd, 0), change24hPct: round(h.change24h, 1) })),
        bestTrades: report.best.slice(0, 3).map((b) => ({ symbol: b.symbol, realisedUsd: round(b.realizedUsd, 0) })),
      },
      cards: [{ kind: "wallet", address, valueUsd: report.valueUsd, realizedUsd: report.realizedUsd, unrealizedUsd: report.unrealizedUsd, weekUsd }],
    };
  },
};

const trending: Tool = {
  name: "trending_checked",
  description: "The tokens trading most on Solana right now, each with its check answer and risk score.",
  parameters: { type: "object", properties: {} },
  step: () => "Checking what trades most on Solana",
  async run() {
    // Lowest risk first: the question is usually "what passes the checks", and the cards follow the same order as the list.
    const rows = [...(await getTrendingChecks())].sort((x, y) => x.verdict.score - y.verdict.score);
    return {
      data: rows.map((t) => ({ symbol: t.symbol, address: t.address, answer: t.verdict.label, riskScore: t.verdict.score, priceUsd: price(t.price), change24hPct: round(t.change24h, 1), poolMoneyUsd: round(t.liquidity, 0), mainConcern: t.flagged[0]?.text ?? null })),
      cards: rows.slice(0, 4).map((t) => ({ kind: "token" as const, address: t.address, symbol: t.symbol, name: t.name, image: t.image, price: t.price, change24h: t.change24h, liquidity: t.liquidity, exit: exitLevel(t.liquidity)?.label ?? null, verdict: { level: t.verdict.level, label: t.verdict.label, score: t.verdict.score, band: t.verdict.band } })),
    };
  },
};

const market: Tool = {
  name: "market_today",
  description: "How the whole crypto market is doing today: total value and its 24 hour change, the mood index, and Bitcoin, Ethereum and Solana prices.",
  parameters: { type: "object", properties: {} },
  step: () => "Reading the market",
  async run() {
    const [global, mood, top] = await Promise.all([getGlobal().catch(() => null), getMood().catch(() => null), getCoins(null, "market_cap_desc", 100).catch(() => [])]);
    const pick = (id: string) => top.find((c) => c.id === id);
    const coin = (id: string) => { const c = pick(id); return c ? { priceUsd: price(c.price), change24hPct: round(c.h24, 1) } : null; };
    const up = movers(top, "up", 1)[0];
    const down = movers(top, "down", 1)[0];
    return {
      data: {
        allCryptoUsd: round(global?.marketCap ?? null, 0), change24hPct: round(global?.change24h ?? null, 1),
        mood: mood ? `${mood.label}, ${mood.value} of 100 (Fear and Greed index by alternative.me)` : null,
        bitcoin: coin("bitcoin"), ethereum: coin("ethereum"), solana: coin("solana"),
        biggestRiseTop100: up ? `${up.symbol} ${round(up.h24, 1)}%` : null, biggestFallTop100: down ? `${down.symbol} ${round(down.h24, 1)}%` : null,
      },
    };
  },
};

const quote: Tool = {
  name: "swap_quote",
  description: "How much of a Solana token a dollar amount buys right now, paid in SOL, from Jupiter. It only quotes; it never buys.",
  parameters: { type: "object", properties: { token: { type: "string", description: "Token address, symbol or name" }, usd: { type: "number", description: "Dollars to spend, 1 to 10000" } }, required: ["token", "usd"] },
  step: (a) => `Asking Jupiter what $${Number(a.usd) || 0} of ${isAddress(text(a.token, 44)) ? "it" : text(a.token, 20)} gets`,
  async run(a) {
    const usd = Math.min(10_000, Math.max(1, Number(a.usd) || 0));
    const [{ token }, solPrice] = await Promise.all([resolveToken(text(a.token, 60)), getSolPrice().catch(() => null)]);
    if (!token) return { data: { found: false, note: "No Solana token was found for this." } };
    if (!solPrice) return { data: { error: "The SOL price did not load, so no quote. Try again in a moment." } };
    const lamports = Math.floor((usd / solPrice) * 1e9);
    const api = process.env.JUPITER_API_URL ?? "https://lite-api.jup.ag/swap/v1";
    const res = await steadyFetch(`${api}/quote?inputMint=${SOL_MINT}&outputMint=${token.address}&amount=${lamports}&slippageBps=100`, {}, { timeoutMs: 10_000 });
    const json = (await res.json().catch(() => ({}))) as { outAmount?: string; priceImpactPct?: string };
    if (!res.ok || !json.outAmount) return { data: { error: "Jupiter found no route for this swap. The token may have too little pool money.", symbol: token.symbol } };
    const tokens = Number(json.outAmount) / 10 ** token.decimals;
    const impact = json.priceImpactPct != null ? Number(json.priceImpactPct) * 100 : null;
    const { verdict } = runChecks(token);
    return {
      data: { symbol: token.symbol, address: token.address, spendUsd: usd, paySol: round(usd / solPrice, 4), getAbout: Number(tokens.toPrecision(6)), priceMovePct: round(impact, 2), checkAnswer: verdict.label, riskScore: verdict.score, note: "A quote, not a trade. The reader buys on the token page and signs in their own wallet." },
      cards: [{ kind: "quote", address: token.address, symbol: token.symbol, usd, tokens, impactPct: impact }, tokenCard(token, verdict)],
    };
  },
};

/** Dollars per one unit of a money code, a coin or a Solana token. */
async function usdOf(unit: string, rates: Record<string, { name: string; usd: number }>): Promise<{ usd: number; label: string } | null> {
  const u = unit.trim();
  const code = u.toLowerCase().replace(/[^a-z]/g, "");
  if (code === "usd" || code === "dollar" || code === "dollars") return { usd: 1, label: "USD" };
  if (rates[code] && code.length <= 4) return { usd: rates[code].usd, label: code.toUpperCase() };
  if (code === "sol" || code === "solana") {
    const sol = await getSolPrice().catch(() => null);
    return sol ? { usd: sol, label: "SOL" } : null;
  }
  if (code === "btc" || code === "bitcoin" || code === "eth" || code === "ethereum") {
    const id = code.startsWith("b") ? "bitcoin" : "ethereum";
    const coin = await getCoinDetail(id).catch(() => null);
    return coin?.price ? { usd: coin.price, label: coin.symbol } : null;
  }
  const { token } = await resolveToken(u);
  return token?.price ? { usd: token.price, label: token.symbol } : null;
}

const convert: Tool = {
  name: "convert",
  description: "Convert an amount between money and crypto at live prices: dollars, euros, pounds, rupiah and other currencies, SOL, BTC, ETH or any Solana token. Good for 'how much SOL is 50 euros' or 'what is 1 million BONK in rupiah'.",
  parameters: { type: "object", properties: { amount: { type: "number" }, from: { type: "string", description: "Currency code like EUR, or a token" }, to: { type: "string", description: "Currency code like IDR, or a token" } }, required: ["amount", "from", "to"] },
  step: (a) => `Converting ${Number(a.amount) || 0} ${text(a.from, 12)} to ${text(a.to, 12)}`,
  async run(a) {
    const amount = Number(a.amount);
    if (!Number.isFinite(amount) || amount <= 0) return { data: { error: "The amount must be a positive number." } };
    const rates = await getFiatRates().catch(() => ({}));
    const [from, to] = await Promise.all([usdOf(text(a.from, 40), rates), usdOf(text(a.to, 40), rates)]);
    if (!from || !to) return { data: { error: `No live price for ${!from ? text(a.from) : text(a.to)}.` } };
    const result = (amount * from.usd) / to.usd;
    return { data: { amount, from: from.label, to: to.label, result: Number(result.toPrecision(6)), oneFromInTo: Number((from.usd / to.usd).toPrecision(6)), via: "CoinGecko prices and exchange rates" } };
  },
};

export const TOOLS: Tool[] = [checkToken, findToken, walletReport, trending, market, quote, convert];

/** The tool list in the shape the chat API expects. */
export const TOOL_SPECS = TOOLS.map((t) => ({ type: "function" as const, function: { name: t.name, description: t.description, parameters: t.parameters } }));
