import { SOL_MINT } from "./address";
import { usdCompact } from "./format";
import type { TokenDetail } from "./onchain";

export type CheckStatus = "ok" | "warn" | "bad" | "nodata";
export type CheckGroup = "exit" | "control" | "crowd" | "price" | "project";
export type Check = {
  id: string;
  group: CheckGroup;
  title: string;
  status: CheckStatus;
  /** What was found, with the number behind it */
  text: string;
  /** Why a buyer should care */
  why: string;
  /** The lines that decide fine, look twice or problem */
  rule: string;
  /** What the buyer can do about it */
  tip: string;
  /** The most risk points this check can add */
  weight: number;
  /** The risk points it added: all of them for a problem, half for look twice */
  points: number;
};
export type RiskBand = "Low" | "Moderate" | "High" | "Severe";
export type Verdict = {
  level: "clear" | "slow" | "walk";
  label: string;
  summary: string;
  /** 0 to 100. Higher means more was found to worry about. */
  score: number;
  band: RiskBand;
  /** How many checks had data, out of how many ran */
  counted: number;
  total: number;
};

export const GROUPS: { id: CheckGroup; title: string; note: string }[] = [
  { id: "exit", title: "Can you get out?", note: "Whether a sale would go through, and at what cost." },
  { id: "control", title: "Who controls it?", note: "Powers over the token and how the supply is shared." },
  { id: "crowd", title: "Is anyone there?", note: "How old it is and how many people hold and trade it." },
  { id: "price", title: "What is the price doing?", note: "Moves large enough to change the picture." },
  { id: "project", title: "Who is behind it?", note: "What the project says about itself and how it launched." },
];

export type CheckInfo = { group: CheckGroup; title: string; weight: number; why: string; rule: string; tip: string };

/** The fixed part of every check: what it is for and how it is judged. The finding is added per token. */
export const CHECK_INFO: Record<string, CheckInfo> = {
  exit: {
    group: "exit", title: "Selling again", weight: 11,
    why: "You sell into a pool of money. When the pool is small, your own sale pushes the price down before it finishes, so you get less than the price on screen.",
    rule: "Fine from $250K across the token's pools. Look twice from $50K. Problem below $50K. Below $10K the answer is always Walk away.",
    tip: "Buy an amount small enough that you could sell it into this pool. Get a quote for selling before you buy.",
  },
  honeypot: {
    group: "exit", title: "Sell test", weight: 10,
    why: "Some tokens are built so that buying works and selling does not. The money that goes in never comes out.",
    rule: "Fine when a simulated sale went through. Problem when it failed. No data when nobody has run the test.",
    tip: "With no test on record, buy the smallest amount you can and sell it straight away to see if it works.",
  },
  depth: {
    group: "exit", title: "Pool against value", weight: 4,
    why: "Market cap is price times supply. It is a number on paper. Only the pool money can actually be taken out, so a big value over a small pool cannot be cashed.",
    rule: "Fine when the pools hold 3% of the market cap or more, or at least $1M. Look twice from 1%. Problem below 1%.",
    tip: "Read the market cap as a ceiling nobody can reach. The pool money is the figure that counts.",
  },
  turnover: {
    group: "exit", title: "Churn", weight: 2,
    why: "When a small pool trades many times its own size in a day, much of that is often the same few bots passing the token back and forth to look busy.",
    rule: "Fine when 24 hour volume is under 30 times the pool money. Look twice above that.",
    tip: "Do not read the volume as demand. Look at how many different wallets traded instead.",
  },
  mint: {
    group: "control", title: "New supply", weight: 8,
    why: "If someone can still create tokens, they can make as many as they like and sell them. Every new token makes yours worth less.",
    rule: "Fine when the power to create tokens has been given up. Problem when someone still holds it.",
    tip: "Trust this only if you know who holds the power and why, as with a stablecoin issuer.",
  },
  freeze: {
    group: "control", title: "Freezing", weight: 9,
    why: "A freeze power lets its holder lock the token inside your wallet. A frozen token cannot be sold or sent.",
    rule: "Fine when the power to freeze has been given up. Problem when someone still holds it.",
    tip: "Avoid it unless the issuer is a regulated company that says why it keeps the power.",
  },
  top10: {
    group: "control", title: "Biggest holders", weight: 8,
    why: "When a few wallets hold most of the supply, one of them selling can drop the price before you react.",
    rule: "Fine when the 10 biggest wallets hold under 25%. Look twice from 25%. Problem from 50%, unless the token has 10,000 holders or more, where some of the biggest wallets are usually exchanges or locked pools.",
    tip: "Open the Holders section and see whether the biggest wallets are pools and exchanges or ordinary wallets.",
  },
  spread: {
    group: "control", title: "Everyone else", weight: 4,
    why: "This is the share held by all wallets outside the 40 biggest. A small share means there is no wide crowd of holders, only a few large ones.",
    rule: "Fine when wallets outside the top 40 hold half or more, or a quarter or more on a token with 10,000 holders. Look twice from 25%. Problem below 25%.",
    tip: "A token held by a crowd is harder for one wallet to move. Prefer a wide spread.",
  },
  dev: {
    group: "control", title: "Creator's share", weight: 6,
    why: "The wallet that created the token paid nothing for its share. If that share is large, the creator can sell it onto buyers at any time.",
    rule: "Fine under 5% of the supply. Look twice from 5%. Problem from 15%.",
    tip: "Open the creator wallet from the About section and see whether it has been selling.",
  },
  age: {
    group: "crowd", title: "Age", weight: 8,
    why: "Most new tokens lose nearly all their value within days. One that has traded for weeks has at least survived its first sellers.",
    rule: "Problem under 1 hour old. Look twice under 7 days. Fine after that.",
    tip: "On a brand new token, only use money you are ready to lose completely.",
  },
  holders: {
    group: "crowd", title: "Number of holders", weight: 5,
    why: "Few holders means few people to sell to later, and it is easier for a small group to move the price between themselves.",
    rule: "Fine from 1,000 wallets. Look twice from 100. Problem below 100.",
    tip: "Check the holders chart further down to see if the number is growing or shrinking.",
  },
  traders: {
    group: "crowd", title: "Wallets trading", weight: 4,
    why: "This counts different wallets, not trades. A token can show thousands of trades made by a handful of wallets.",
    rule: "Fine from 100 different wallets in 24 hours. Look twice from 20. Problem below 20.",
    tip: "Compare this with the number of trades. Many trades from few wallets is machine activity.",
  },
  pressure: {
    group: "crowd", title: "Last hour", weight: 3,
    why: "More sells than buys in the last hour shows which way people are moving right now.",
    rule: "Fine while sells are not more than 1.5 times buys. Look twice above that.",
    tip: "If you still want in, wait for the selling to slow and watch the Order flow column.",
  },
  interest: {
    group: "crowd", title: "Trading pace", weight: 2,
    why: "A token people have stopped trading gets harder to sell every hour, even when the pool money is still there.",
    rule: "Fine when the last hour traded at 15% or more of the day's average hourly pace. Look twice below that. Not judged for pools under a day old or with under $10K of daily volume.",
    tip: "If the pace has dropped, check whether the price is still holding before you add more.",
  },
  swing: {
    group: "price", title: "24 hour move", weight: 5,
    why: "A token that lost half its value in a day is usually being left, not discounted. One that rose many times over is often bought at the top.",
    rule: "Problem when the price fell 50% or more in 24 hours. Look twice when it fell 25% or more, or rose 500% or more. A fall of 90% or more in a day is always Walk away.",
    tip: "Look at the chart on the 1 hour setting to see whether the move is over or still going.",
  },
  hour: {
    group: "price", title: "1 hour move", weight: 3,
    why: "A sharp fall in the last hour means sellers are active right now, while you are looking at the page.",
    rule: "Problem when the price fell 30% or more in the last hour. Look twice from 15%.",
    tip: "Do not buy into a fall. Wait and see where it settles.",
  },
  links: {
    group: "project", title: "Project links", weight: 2,
    why: "Anyone can create a token in a minute. A project that names a website or a social account at least gives you something to look into.",
    rule: "Fine when a website, X, Telegram or Discord is on record. Look twice when there is none.",
    tip: "Open the links in the About section. A link proves nothing on its own, so read what is there.",
  },
  score: {
    group: "project", title: "GeckoTerminal score", weight: 3,
    why: "GeckoTerminal scores every token from 0 to 100 on its pool, trading, age, listed information and holders. It is a second opinion from the data provider.",
    rule: "Fine from 70. Look twice from 40. Problem below 40.",
    tip: "Read it as a summary of the same data, not as a rating of the project.",
  },
  curve: {
    group: "project", title: "Bonding curve", weight: 3,
    why: "A token on a launchpad curve can only be bought and sold on that launchpad. It moves to an open pool only if enough people buy, and most never get there.",
    rule: "Look twice while the curve is not complete. Fine once it has graduated.",
    tip: "Check how far along the curve is in the result box at the top of the page.",
  },
};

const pct = (v: number) => `${v.toFixed(1)}%`;

/**
 * The money a sale can be routed through: the larger of the main pool's own figure (reserve_in_usd) and
 * CoinGecko's token-wide figure (total_reserve_in_usd). The two can differ a lot: a token with one big pool
 * often has a token-wide figure well below that pool's. Every screen that says "pool money" for a token
 * shows this number, so it always matches the checks.
 */
export function sellable(token: TokenDetail): number | null {
  const main = token.pool?.liquidity ?? null;
  const all = token.liquidity ?? null;
  if (main == null && all == null) return null;
  return Math.max(main ?? 0, all ?? 0);
}

/** Plain-word checks built from CoinGecko onchain data. They describe what was found and never promise safety. */
export function runChecks(token: TokenDetail): { checks: Check[]; verdict: Verdict } {
  const checks: Check[] = [];
  const info = token.info;
  const pool = token.pool;
  const add = (id: string, status: CheckStatus, text: string) => {
    const base = CHECK_INFO[id];
    checks.push({ id, ...base, status, text, points: status === "bad" ? base.weight : status === "warn" ? base.weight / 2 : 0 });
  };

  // A sale is routed across every pool of the token, so the money in all of them is what counts.
  const liq = sellable(token);
  // SOL itself trades in thousands of pools. The one CoinGecko lists first says nothing about SOL.
  const native = token.address === SOL_MINT;
  if (liq == null) add("exit", "nodata", "No pool money figure for this token.");
  else if (liq >= 250_000) add("exit", "ok", `${usdCompact(liq)} sits in its pools, so normal sized sells go through.`);
  else if (liq >= 50_000) add("exit", "warn", `${usdCompact(liq)} sits in its pools. Small sells are fine, large ones will move the price.`);
  else add("exit", "bad", `Only ${usdCompact(liq)} sits in its pools. You may not be able to sell without a large loss.`);

  const honeypot = info?.honeypot;
  if (honeypot === "no") add("honeypot", "ok", "A sell test passed. The token can be sold.");
  else if (honeypot === "yes") add("honeypot", "bad", "A sell test failed. Buyers of this token cannot sell it.");
  else add("honeypot", "nodata", "No sell test on record for this token.");

  const cap = token.marketCap ?? token.fdv;
  const allPools = liq;
  if (cap == null || allPools == null || cap <= 0) add("depth", "nodata", "No market cap or pool money figure to compare.");
  else {
    const share = (allPools / cap) * 100;
    const line = `The pools hold ${usdCompact(allPools)} against a market cap of ${usdCompact(cap)}, which is ${share < 0.1 ? "under 0.1%" : pct(share)}.`;
    if (share >= 3 || allPools >= 1_000_000) add("depth", "ok", line);
    else if (share >= 1) add("depth", "warn", `${line} Most of that value could not be sold.`);
    else add("depth", "bad", `${line} The value on paper is far larger than what could ever be sold.`);
  }

  const volume = token.volume24h;
  if (volume == null || allPools == null || allPools <= 0) add("turnover", "nodata", "No volume or pool money figure to compare.");
  else {
    const times = volume / allPools;
    if (times > 30) add("turnover", "warn", `${usdCompact(volume)} traded in 24 hours through ${usdCompact(allPools)} of pool money, ${Math.round(times)} times its size.`);
    else add("turnover", "ok", `${usdCompact(volume)} traded in 24 hours, ${times < 0.1 ? "under 0.1" : times.toFixed(1)} times the pool money.`);
  }

  const mint = info?.mintAuthority;
  if (mint === "no") add("mint", "ok", "Nobody can create more of this token.");
  else if (mint === "yes") add("mint", "bad", "Someone can still create more tokens, which would shrink the value of yours.");
  else add("mint", "nodata", "No data on who can create more tokens.");

  const freeze = info?.freezeAuthority;
  if (freeze === "no") add("freeze", "ok", "Nobody can freeze the tokens in your wallet.");
  else if (freeze === "yes") add("freeze", "bad", "Someone can freeze this token in your wallet, which would stop you from selling.");
  else add("freeze", "nodata", "No data on who can freeze this token.");

  const holders = info?.holderCount;
  const wide = (holders ?? 0) >= 10_000;
  const top10 = info?.top10Pct;
  if (top10 == null) add("top10", "nodata", "No holder data for this token.");
  else if (top10 < 25) add("top10", "ok", `The 10 biggest wallets hold ${pct(top10)} of the supply.`);
  else if (top10 < 50) add("top10", "warn", `The 10 biggest wallets hold ${pct(top10)}. If one sells, the price can drop.`);
  else if (wide) add("top10", "warn", `The 10 biggest wallets hold ${pct(top10)}. With this many holders, some of those are likely exchanges or locked pools.`);
  else add("top10", "bad", `The 10 biggest wallets hold ${pct(top10)}. A few wallets control this price.`);

  const rest = info?.split?.rest;
  if (rest == null) add("spread", "nodata", "No breakdown of holders by size.");
  else if (rest >= 50 || (wide && rest >= 25)) add("spread", "ok", `Wallets outside the 40 biggest hold ${pct(rest)} of the supply.`);
  else if (rest >= 25 || wide) add("spread", "warn", `Wallets outside the 40 biggest hold ${pct(rest)}. Most of the supply sits with a few.`);
  else add("spread", "bad", `Wallets outside the 40 biggest hold only ${pct(rest)}. There is no wide crowd of holders.`);

  const dev = info?.devPct;
  if (dev == null) add("dev", "nodata", "No data on what the creator holds.");
  else if (dev < 5) add("dev", "ok", `The creator holds ${pct(dev)} of the supply.`);
  else if (dev < 15) add("dev", "warn", `The creator holds ${pct(dev)} of the supply.`);
  else add("dev", "bad", `The creator holds ${pct(dev)} of the supply and could sell it at any time.`);

  const hours = pool?.ageHours;
  if (native) add("age", "nodata", "Not judged for SOL itself, which has traded since 2020.");
  else if (hours == null || Number.isNaN(hours)) add("age", "nodata", "No creation date for the main pool.");
  else {
    const age = hours < 1 ? "less than an hour" : hours < 48 ? `${Math.round(hours)} hours` : `${Math.round(hours / 24)} days`;
    if (hours < 1) add("age", "bad", `The main pool is ${age} old. Most brand new tokens lose their value fast.`);
    else if (hours < 168) add("age", "warn", `The main pool is ${age} old. It has not been tested by time yet.`);
    else add("age", "ok", `The main pool has been trading for ${age}.`);
  }

  if (holders == null) add("holders", "nodata", "No holder count for this token.");
  else if (holders >= 1000) add("holders", "ok", `${holders.toLocaleString("en-US")} wallets hold this token.`);
  else if (holders >= 100) add("holders", "warn", `${holders.toLocaleString("en-US")} wallets hold this token. That is a small crowd.`);
  else add("holders", "bad", `Only ${holders.toLocaleString("en-US")} wallets hold this token.`);

  const h24 = pool?.h24;
  if (native) add("traders", "nodata", "Not judged for SOL itself: it trades in thousands of pools, and this counts only one.");
  else if (!h24) add("traders", "nodata", "No count of trading wallets for the last 24 hours.");
  else {
    // A wallet that both bought and sold is counted on each side, so the larger side is the safe lower bound.
    const wallets = Math.max(h24.buyers, h24.sellers);
    const line = `${h24.buyers.toLocaleString("en-US")} wallets bought and ${h24.sellers.toLocaleString("en-US")} sold in 24 hours, across ${(h24.buys + h24.sells).toLocaleString("en-US")} trades.`;
    if (wallets >= 100) add("traders", "ok", line);
    else if (wallets >= 20) add("traders", "warn", `${line} That is a small group.`);
    else add("traders", "bad", `${line} Almost nobody is trading it.`);
  }

  const h1 = pool?.h1;
  if (!h1 || h1.buys + h1.sells === 0) add("pressure", "nodata", "No trades in the last hour.");
  else if (h1.sells > h1.buys * 1.5) add("pressure", "warn", `${h1.sells} sells against ${h1.buys} buys in the last hour. More people are leaving than entering.`);
  else add("pressure", "ok", `${h1.buys} buys and ${h1.sells} sells in the last hour.`);

  const volH1 = pool?.volume.h1;
  const volH24 = pool?.volume.h24;
  if (native || volH1 == null || volH24 == null || hours == null || hours < 24 || volH24 < 10_000) add("interest", "nodata", "Not judged: the pool is under a day old, or it trades too little to compare an hour with a day.");
  else {
    const pace = ((volH1 * 24) / volH24) * 100;
    if (pace < 15) add("interest", "warn", `The last hour traded ${usdCompact(volH1)}, which is ${Math.round(pace)}% of the day's average pace. Trading has slowed.`);
    else add("interest", "ok", `The last hour traded ${usdCompact(volH1)}, ${Math.round(pace)}% of the day's average pace.`);
  }

  const day = pool?.change.h24;
  if (day == null) add("swing", "nodata", "No 24 hour price change on record.");
  else if (day <= -90) add("swing", "bad", `The price fell ${Math.abs(day).toFixed(0)}% in 24 hours. A fall this deep usually means the money has left the token.`);
  else if (day <= -50) add("swing", "bad", `The price fell ${Math.abs(day).toFixed(0)}% in 24 hours.`);
  else if (day <= -25) add("swing", "warn", `The price fell ${Math.abs(day).toFixed(0)}% in 24 hours.`);
  else if (day >= 500) add("swing", "warn", `The price rose ${day.toFixed(0)}% in 24 hours. Rises this sharp are often followed by sharp falls.`);
  else add("swing", "ok", `The price moved ${day >= 0 ? "up" : "down"} ${Math.abs(day).toFixed(1)}% in 24 hours.`);

  const lastHour = pool?.change.h1;
  if (lastHour == null) add("hour", "nodata", "No 1 hour price change on record.");
  else if (lastHour <= -30) add("hour", "bad", `The price fell ${Math.abs(lastHour).toFixed(0)}% in the last hour. It is being sold right now.`);
  else if (lastHour <= -15) add("hour", "warn", `The price fell ${Math.abs(lastHour).toFixed(0)}% in the last hour.`);
  else add("hour", "ok", `The price moved ${lastHour >= 0 ? "up" : "down"} ${Math.abs(lastHour).toFixed(1)}% in the last hour.`);

  if (!info) add("links", "nodata", "No project information on record.");
  else {
    const named = [info.website && "a website", info.twitter && "an X account", info.telegram && "a Telegram", info.discord && "a Discord"].filter(Boolean) as string[];
    if (named.length === 0) add("links", "warn", "No website or social account is on record for this token.");
    else add("links", "ok", `Lists ${named.length === 1 ? named[0] : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`}.`);
  }

  const score = info?.trustScore;
  if (score == null) add("score", "nodata", "No score for this token.");
  else if (score >= 70) add("score", "ok", `${Math.round(score)} of 100 for pool, trading, age, info and holders.`);
  else if (score >= 40) add("score", "warn", `${Math.round(score)} of 100 for pool, trading, age, info and holders.`);
  else add("score", "bad", `${Math.round(score)} of 100 for pool, trading, age, info and holders.`);

  if (token.launchpad) {
    if (token.launchpad.completed) add("curve", "ok", "It filled its launchpad bonding curve and now trades in an open pool.");
    else add("curve", "warn", `Still on its launchpad bonding curve, ${(token.launchpad.pct ?? 0).toFixed(0)}% of the way to graduating.`);
  }

  // Worst first inside each group, so the reason for a result is the first thing read.
  const rank: Record<CheckStatus, number> = { bad: 0, warn: 1, ok: 2, nodata: 3 };
  const order = new Map(GROUPS.map((g, i) => [g.id, i]));
  const index = new Map(checks.map((c, i) => [c.id, i]));
  checks.sort((a, b) => (order.get(a.group) ?? 0) - (order.get(b.group) ?? 0) || rank[a.status] - rank[b.status] || (index.get(a.id) ?? 0) - (index.get(b.id) ?? 0));

  const bad = checks.filter((c) => c.status === "bad").sort((a, b) => b.weight - a.weight);
  const warn = checks.filter((c) => c.status === "warn").sort((a, b) => b.weight - a.weight);
  const known = checks.filter((c) => c.status !== "nodata");
  const possible = known.reduce((sum, c) => sum + c.weight, 0);
  const points = known.reduce((sum, c) => sum + c.points, 0);
  const thin = known.length < 8;

  // Some findings settle the matter on their own, whatever the other checks say.
  let floor = 0;
  if (bad.length > 0 || thin) floor = 12;
  if (bad.length >= 2) floor = 35;
  if (liq != null && liq < 10_000) floor = 60;
  // A token that lost 90% or more in a day has usually been left by its money, whatever its other checks say.
  const crash = day != null && day <= -90 ? checks.find((c) => c.id === "swing") : undefined;
  if (crash) floor = Math.max(floor, 35);
  if (bad.some((c) => c.id === "freeze")) floor = 80;
  if (bad.some((c) => c.id === "honeypot")) floor = 90;
  const risk = Math.min(100, Math.max(floor, possible > 0 ? Math.round((points / possible) * 100) : 0));
  const band: RiskBand = risk >= 65 ? "Severe" : risk >= 35 ? "High" : risk >= 12 ? "Moderate" : "Low";
  const shared = { score: risk, band, counted: known.length, total: checks.length };

  let verdict: Verdict;
  if (risk >= 35) {
    // The headline is the heaviest problem, except that a crash comes before everything but a failed sell test or frozen accounts.
    const gravest = bad.find((c) => c.id === "honeypot" || c.id === "freeze");
    verdict = { level: "walk", label: "Walk away", summary: (gravest ?? crash ?? bad[0])?.text ?? warn[0]?.text ?? "Several checks came back with a problem.", ...shared };
  } else if (risk >= 12) {
    const first = bad[0] ?? warn[0];
    verdict = {
      level: "slow", label: "Slow down",
      summary: first ? first.text : `Too little data to judge: only ${known.length} of ${checks.length} checks had anything to go on.`,
      ...shared,
    };
  } else {
    // A Clear token can still have points worth a second look; the summary says so instead of "nothing worrying".
    const second = warn.length === 0 ? "" : ` ${warn.length === 1 ? "One point is" : `${warn.length} points are`} worth a second look.`;
    verdict = { level: "clear", label: "Clear", summary: `No problems were found in these checks.${second} Prices can still fall.`, ...shared };
  }
  return { checks, verdict };
}

/** The token in one paragraph, put together from the same numbers the checks use. No model writes it, so it cannot say more than the data does. */
export function summarize(token: TokenDetail, checks: Check[], verdict: Verdict): string {
  const hours = token.pool?.ageHours;
  const age = hours == null ? null : hours < 1 ? "less than an hour" : hours < 48 ? `${Math.round(hours)} hours` : `${Math.round(hours / 24)} days`;
  const holders = token.info?.holderCount;
  const money = sellable(token);
  const cap = token.marketCap ?? token.fdv;
  const day = token.pool?.change.h24;
  const bad = checks.filter((c) => c.status === "bad").sort((a, b) => b.weight - a.weight);
  const warn = checks.filter((c) => c.status === "warn").sort((a, b) => b.weight - a.weight);
  const parts: string[] = [];
  parts.push(
    `${token.name} (${token.symbol})${age ? ` has traded for ${age}` : " has no pool age on record"}${holders != null ? ` and is held by ${holders.toLocaleString("en-US")} wallets` : ""}.`,
  );
  if (money != null) parts.push(`${usdCompact(money)} sits in its pools${cap ? `, against a market cap of ${usdCompact(cap)}` : ""}.`);
  if (day != null) parts.push(Math.abs(day) < 0.05 ? "The price has not moved in 24 hours." : `The price is ${day > 0 ? "up" : "down"} ${Math.abs(day).toFixed(1)}% in 24 hours.`);
  const count = (n: number, one: string, many: string) => (n === 0 ? `none ${one}` : `${n} ${n === 1 ? one : many}`);
  parts.push(
    `Of ${verdict.counted} checks with data, ${count(bad.length, "came back with a problem", "came back with a problem")} and ${count(warn.length, "needs a second look", "need a second look")}, which makes a risk score of ${verdict.score} of 100 (${verdict.band.toLowerCase()}).`,
  );
  // The first finding is the headline of the result box, so the paragraph goes on to the one after it.
  const lead = bad[0] ?? warn[0];
  const next = [...bad, ...warn].find((c) => c !== lead && c.text !== verdict.summary);
  if (lead && lead.text !== verdict.summary) parts.push(`${lead.status === "bad" ? "The main problem" : "Worth a second look"}: ${lead.text}`);
  else if (next) parts.push(`${next.status === "bad" ? "Also a problem" : "Also worth a look"}: ${next.text}`);
  else if (!lead) parts.push("Nothing in the checks stood out. That describes today, not tomorrow.");
  return parts.join(" ");
}

