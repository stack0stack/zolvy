// Zolvy Check, background worker. It is the only part that talks to Zolvy: pages never call Zolvy
// themselves, and no key of any kind is kept here. Zolvy's server holds the CoinGecko and AI keys
// and runs the checks. The worker also keeps the watchlist, sends alert notices and opens Zolvy in
// the side panel.

/** Edge keeps Copilot in the same sidebar as extension panels, so on Edge Zolvy always opens in a tab. */
const EDGE = /\bEdg\//.test(navigator.userAgent);
const LIVE = "https://zolvy-production.up.railway.app";
const LOCAL = "http://localhost:3000";
const DEFAULTS = { server: LIVE, everywhere: true, auto: true, openIn: EDGE ? "tab" : "side", off: {}, wallet: "", dev: false, cur: "USD" };
const FRESH_MS = 3 * 60_000;
const STALE_MS = 30 * 60_000;
const SOL = "So11111111111111111111111111111111111111112";
const ALLOWED = [/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/, /^https:\/\/[a-z0-9-]+\.vercel\.app$/, /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/, /^https:\/\/[a-z0-9-]+\.up\.railway\.app$/];

async function settings() {
  const stored = await chrome.storage.sync.get(DEFAULTS);
  return { ...DEFAULTS, ...stored, server: String(stored.server || DEFAULTS.server).replace(/\/+$/, ""), off: stored.off || {} };
}

// ---------------------------------------------------------------- reaching Zolvy
let live = null; // the address that answered last, when the saved one did not

/** fetch from Zolvy. When the saved address does not answer, Zolvy on this computer is tried. */
async function reach(path, init = {}, timeoutMs = 25_000) {
  const { server } = await settings();
  // The saved address first, then Zolvy online, then Zolvy on this computer.
  const tries = [...new Set([live, server, LIVE, LOCAL].filter(Boolean))];
  let lastError = null;
  for (const base of tries) {
    try {
      const res = await fetch(`${base}${path}`, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      live = base === server ? null : base;
      return { res, base };
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(lastError?.name === "TimeoutError" ? "Zolvy took too long to answer." : `Zolvy could not be reached at ${server}.`);
}

/** GET JSON from Zolvy, tried three times when the failure is the kind that passes. */
async function getJson(path) {
  let last = "Zolvy did not answer.";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const { res } = await reach(path);
      if (res.ok) return await res.json();
      const body = await res.json().catch(() => null);
      last = body?.error || `Zolvy answered ${res.status}.`;
      if (res.status < 500 && res.status !== 429) break;
    } catch (error) {
      last = error.message;
    }
    await new Promise((r) => setTimeout(r, attempt === 1 ? 600 : 1_800));
  }
  throw new Error(last);
}

const current = async () => live || (await settings()).server;

// ---------------------------------------------------------------- the reader's money
/** Money the reader can pick, and how people who use it write it. Kept in step with src/lib/pay.ts in the app. */
const MONEY = { EUR: "en-IE", GBP: "en-GB", CAD: "en-US", AUD: "en-US", MYR: "ms-MY", NGN: "en-NG", PHP: "en-PH", USD: "en-US", IDR: "id-ID", SGD: "en-US", INR: "en-IN", JPY: "en-US", BRL: "pt-BR", MXN: "en-US", THB: "th-TH", VND: "vi-VN", ZAR: "en-ZA", TRY: "tr-TR", KRW: "ko-KR", CHF: "de-CH" };
const WHOLE = new Set(["IDR", "VND", "JPY", "KRW"]);
/** A price in a money: Rp 3.731, EUR 0.2025, with four significant digits under one unit. */
function fiat(v, cur = "USD") {
  if (v == null || !Number.isFinite(Number(v))) return "no price";
  const n = Number(v);
  const opts = Math.abs(n) >= 1 ? { maximumFractionDigits: WHOLE.has(cur) ? 0 : 2 } : { maximumSignificantDigits: 4 };
  try {
    return new Intl.NumberFormat(MONEY[cur] || "en-US", { style: "currency", currency: cur, ...opts }).format(n);
  } catch {
    return `${n} ${cur}`;
  }
}
/** CoinGecko's rates from Zolvy, kept for two minutes: one USDC, and one SOL, in every money. */
const rates = () => remembered("rates", 120_000, () => getJson("/api/pay/rates"));
/** How much of a money one US dollar is, or null when the rate is not known right now. */
async function perUsd(cur) {
  if (!cur || cur === "USD") return 1;
  const r = await rates().catch(() => null);
  return r?.rates?.[cur] && r?.rates?.USD ? r.rates[cur] / r.rates.USD : null;
}

// ---------------------------------------------------------------- checks, kept between worker restarts
async function check(addresses, force = false) {
  const unique = [...new Set(addresses)].slice(0, 36);
  const keys = unique.map((a) => `c:${a}`);
  const saved = force ? {} : await chrome.storage.session.get(keys);
  const now = Date.now();
  const missing = unique.filter((a) => !(saved[`c:${a}`] && now - saved[`c:${a}`].at < FRESH_MS));
  const fresh = {};
  for (let i = 0; i < missing.length; i += 12) {
    const batch = missing.slice(i, i + 12);
    try {
      const json = await getJson(`/api/checks?addresses=${batch.join(",")}`);
      for (const item of json.items || []) fresh[`c:${item.query || item.address}`] = { at: Date.now(), item };
    } catch (error) {
      // An answer that is a little old beats no answer when Zolvy is slow or away.
      const usable = batch.filter((a) => saved[`c:${a}`] && now - saved[`c:${a}`].at < STALE_MS);
      if (usable.length < batch.length) throw error;
    }
  }
  if (Object.keys(fresh).length) await chrome.storage.session.set(fresh).catch(() => {});
  return unique.map((a) => fresh[`c:${a}`]?.item || saved[`c:${a}`]?.item || { query: a, address: a, found: false, kind: "unknown" });
}

const memo = new Map();
/** A short memory for the heavier reads, so switching tabs in a panel costs nothing. */
async function remembered(key, ms, load) {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value;
  const value = await load();
  if (memo.size > 300) memo.clear();
  memo.set(key, { at: Date.now(), value });
  return value;
}

const tokenFull = (address) => remembered(`t:${address}`, 60_000, () => getJson(`/api/token?address=${address}`));

/**
 * A Jupiter quote. A buy spends lamports of SOL; a sale sells raw units of the token. A buy also asks
 * what selling the tokens straight back would return, which shows the cost of getting in and out.
 */
async function quote({ address, side, lamports, raw }) {
  const full = await tokenFull(address);
  const solPrice = full.solPrice || null;
  const decimals = full.token.decimals ?? 0;
  const route = (q) => [...new Set((q.routePlan || []).map((r) => r.swapInfo?.label).filter(Boolean))].slice(0, 3).join(" and ");
  if (side === "sell") {
    if (!/^[1-9]\d{0,30}$/.test(String(raw))) throw new Error("No amount to sell.");
    const sell = await getJson(`/api/quote?inputMint=${address}&outputMint=${SOL}&amount=${raw}&slippageBps=100`);
    const sol = Number(sell.quote.outAmount) / 1e9;
    return { side, sol, usd: solPrice ? sol * solPrice : null, tokens: Number(raw) / 10 ** decimals, impact: Number(sell.quote.priceImpactPct) * 100, route: route(sell.quote) };
  }
  const amount = Math.floor(Number(lamports));
  if (!(amount >= 1000)) throw new Error("That amount is too small for a quote.");
  const buy = await getJson(`/api/quote?inputMint=${SOL}&outputMint=${address}&amount=${amount}&slippageBps=100`);
  const tokens = Number(buy.quote.outAmount) / 10 ** decimals;
  let usdBack = null;
  try {
    const back = await getJson(`/api/quote?inputMint=${address}&outputMint=${SOL}&amount=${buy.quote.outAmount}&slippageBps=100`);
    usdBack = solPrice ? (Number(back.quote.outAmount) / 1e9) * solPrice : null;
  } catch {
    // The sale quote is extra. The buy quote stands without it.
  }
  return { side: "buy", tokens, impact: Number(buy.quote.priceImpactPct) * 100, route: route(buy.quote), usdBack };
}

/** SOL and one token held by the reader's wallet (its public address, from the settings). */
async function balance(mint, fresh) {
  const { wallet } = await settings();
  if (!wallet) return { wallet: null };
  if (fresh) {
    memo.delete(`b:${wallet}`);
    memo.delete(`b:${wallet}:${mint}`);
  }
  const [sol, token] = await Promise.all([
    remembered(`b:${wallet}`, 15_000, () => getJson(`/api/balance?address=${wallet}`)),
    mint ? remembered(`b:${wallet}:${mint}`, 15_000, () => getJson(`/api/balance?address=${wallet}&mint=${mint}`)) : null,
  ]);
  return { wallet, sol: sol.lamports / 1e9, raw: token?.raw ?? null, decimals: token?.decimals ?? null };
}

/** What tickers such as $NIO stand for on Solana, kept ten minutes between worker restarts. */
async function tickers(list) {
  const clean = [...new Set(list.map((x) => String(x).replace(/^\$/, "").toUpperCase()).filter((x) => /^[A-Z][A-Z0-9]{1,11}$/.test(x)))].slice(0, 40);
  const keys = clean.map((x) => `s:${x}`);
  const saved = await chrome.storage.session.get(keys);
  const now = Date.now();
  const missing = clean.filter((x) => !(saved[`s:${x}`] && now - saved[`s:${x}`].at < 10 * 60_000));
  const fresh = {};
  for (let i = 0; i < missing.length; i += 20) {
    const json = await getJson(`/api/symbols?list=${missing.slice(i, i + 20).join(",")}`);
    for (const item of json.items || []) fresh[`s:${item.symbol}`] = { at: Date.now(), item };
  }
  if (Object.keys(fresh).length) await chrome.storage.session.set(fresh).catch(() => {});
  return clean.map((x) => fresh[`s:${x}`]?.item || saved[`s:${x}`]?.item || { symbol: x, address: null });
}

async function remember(item) {
  if (!item?.found) return;
  const { recent = [] } = await chrome.storage.local.get({ recent: [] });
  const next = [{ address: item.address, symbol: item.symbol, image: item.image, label: item.verdict?.label, level: item.verdict?.level, score: item.verdict?.score, at: Date.now() }, ...recent.filter((r) => r.address !== item.address)].slice(0, 8);
  await chrome.storage.local.set({ recent: next });
}

// ---------------------------------------------------------------- watchlist and alerts
async function watchlist() {
  const { watch = [] } = await chrome.storage.local.get({ watch: [] });
  return watch;
}
async function saveWatch(watch) {
  await chrome.storage.local.set({ watch });
  const alerts = watch.some((w) => w.above != null || w.below != null || w.changes !== false);
  if (alerts) chrome.alarms.create("watch", { periodInMinutes: 1 });
  else chrome.alarms.clear("watch");
}
const entry = (item) => ({ address: item.address, symbol: item.symbol, name: item.name, image: item.image, level: item.verdict?.level, label: item.verdict?.label, score: item.verdict?.score, changes: true, above: null, below: null, addedAt: Date.now() });

function notify(id, title, message) {
  chrome.notifications.create(id, { type: "basic", iconUrl: "icons/icon128.png", title, message, priority: 1 });
}

let ticks = 0;
async function watchTick() {
  const watch = await watchlist();
  if (!watch.length) return;
  ticks++;
  let changed = false;
  const priced = watch.filter((w) => w.above != null || w.below != null);
  if (priced.length) {
    const json = await getJson(`/api/prices?addresses=${priced.map((w) => w.address).join(",")}`).catch(() => null);
    for (const w of priced) {
      const usdPrice = json?.prices?.[w.address]?.price;
      // An alert set in the reader's money is compared in that money, at CoinGecko's rate right now.
      const per = await perUsd(w.cur);
      if (usdPrice == null || per == null) continue;
      const price = usdPrice * per;
      if (w.above != null && price >= w.above) {
        notify(`p:${w.address}:${Date.now()}`, `${w.symbol} went above your price`, `It is at ${fiat(price, w.cur)} now. Your alert was ${fiat(w.above, w.cur)}.`);
        w.above = null;
        changed = true;
        await bumpBadge();
      }
      if (w.below != null && price <= w.below) {
        notify(`p:${w.address}:${Date.now()}`, `${w.symbol} fell below your price`, `It is at ${fiat(price, w.cur)} now. Your alert was ${fiat(w.below, w.cur)}.`);
        w.below = null;
        changed = true;
        await bumpBadge();
      }
    }
  }
  // The answer itself is looked at every five minutes.
  if (ticks % 5 === 1) {
    const followed = watch.filter((w) => w.changes !== false);
    if (followed.length) {
      const items = await check(followed.map((w) => w.address), true).catch(() => []);
      for (const item of items) {
        const w = watch.find((x) => x.address === (item.query || item.address));
        if (!w || !item.found) continue;
        if (w.level && item.verdict.level !== w.level) {
          notify(`v:${w.address}:${Date.now()}`, `${w.symbol} is now ${item.verdict.label}`, `It was ${w.label}. ${item.verdict.summary}`);
          await bumpBadge();
        }
        if (w.level !== item.verdict.level || w.score !== item.verdict.score) changed = true;
        Object.assign(w, { level: item.verdict.level, label: item.verdict.label, score: item.verdict.score });
      }
    }
  }
  if (changed) await chrome.storage.local.set({ watch });
}

/** A number on the toolbar icon for notices the reader has not looked at yet. Opening the popup clears it. */
async function bumpBadge() {
  const { unseen = 0 } = await chrome.storage.local.get({ unseen: 0 });
  await chrome.storage.local.set({ unseen: unseen + 1 });
  await chrome.action.setBadgeBackgroundColor({ color: "#2B3FE0" });
  await chrome.action.setBadgeText({ text: String(Math.min(unseen + 1, 99)) });
}
async function clearBadge() {
  await chrome.storage.local.set({ unseen: 0 });
  await chrome.action.setBadgeText({ text: "" });
}

/** This week, named by its Monday: a new weekly digest is ready each Monday. */
function weekKey(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
/** Once a week, for the wallet saved in Settings: a notice that the weekly digest is ready, with the week's change. */
async function digestTick() {
  const { wallet, cur } = await settings();
  if (!wallet) return;
  const week = weekKey();
  const { digestWeek } = await chrome.storage.local.get({ digestWeek: "" });
  if (digestWeek === week) return;
  const d = await getJson(`/api/digest?address=${wallet}`).catch(() => null);
  if (!d) return;
  const per = await perUsd(cur);
  const change = d.valueUsd != null && d.weekAgoUsd ? d.valueUsd - d.weekAgoUsd : null;
  const line = change == null || per == null ? "What your wallet is worth, what moved it and what you traded, in plain words." : `Your wallet is ${change >= 0 ? "up" : "down"} ${fiat(Math.abs(change) * per, cur)} on a week ago. See what moved it.`;
  notify(`d:${wallet}:${Date.now()}`, "Your weekly digest is ready", line);
  await chrome.storage.local.set({ digestWeek: week });
  await bumpBadge();
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "watch") void watchTick();
  if (alarm.name === "digest") void digestTick();
});
chrome.notifications.onClicked.addListener(async (id) => {
  const [kind, address] = id.split(":");
  const base = await current();
  if (kind === "d" && address) chrome.tabs.create({ url: `${base}/digest?address=${address}` });
  else if (kind === "c") chrome.tabs.create({ url: `${base}/convert` });
  else if (address) chrome.tabs.create({ url: `${base}/t/${address}` });
  chrome.notifications.clear(id);
});

// ---------------------------------------------------------------- opening Zolvy
/**
 * Opens a Zolvy page in the side panel next to the tab, or in a new tab when the side panel cannot
 * open (or the reader chose tabs). The side panel has to be asked for before anything is awaited.
 */
let openIn = DEFAULTS.openIn;
chrome.storage.sync.get(DEFAULTS).then((s) => (openIn = s.openIn));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && changes.openIn) openIn = changes.openIn.newValue || DEFAULTS.openIn;
});

function openZolvy(path, tab, reply) {
  const asked = !EDGE && openIn !== "tab" && chrome.sidePanel?.open && tab?.id != null ? chrome.sidePanel.open({ tabId: tab.id }).then(() => true, () => false) : Promise.resolve(false);
  chrome.storage.session.set({ sidePath: { path, at: Date.now() } });
  (async () => {
    const inPanel = await asked;
    if (!inPanel) await chrome.tabs.create({ url: `${await current()}${path}`, index: tab?.index != null ? tab.index + 1 : undefined, openerTabId: tab?.id });
    reply?.({ ok: true, where: inPanel ? "side" : "tab" });
  })();
}

// ---------------------------------------------------------------- right click: Check on Zolvy
function addMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "zolvy-check", title: "Check on Zolvy", contexts: ["selection", "link"] });
    chrome.contextMenus.create({ id: "zolvy-convert", title: "Convert with Zolvy", contexts: ["selection"] });
  });
}
chrome.runtime.onInstalled.addListener(() => {
  addMenu();
  chrome.alarms.create("digest", { periodInMinutes: 360, delayInMinutes: 1 });
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: false }).catch(() => {});
  void watchlist().then(saveWatch);
});
chrome.runtime.onStartup.addListener(() => {
  void watchlist().then(saveWatch);
  chrome.alarms.create("digest", { periodInMinutes: 360, delayInMinutes: 1 });
});

/**
 * Reads an amount of money out of selected text: "$25.40", "25 EUR", "Rp 50.000", "0.5 SOL", "1.2k usdc". Returns the
 * amount and its unit (a money code or SOL), or null.
 */
const SIGNS = { $: "USD", "\u20ac": "EUR", "\u00a3": "GBP", "\u20b1": "PHP", "\u20a6": "NGN", "\u00a5": "JPY", "\u20a9": "KRW", "\u0e3f": "THB", "\u20b9": "INR", rp: "IDR", rm: "MYR", "r$": "BRL" };
function readAmount(text) {
  const t = String(text).trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60);
  const m = t.match(/^(rp|rm|r\$|[$\u20ac\u00a3\u20b1\u20a6\u00a5\u20a9\u0e3f\u20b9])?\s*([\d.,]+)\s*(k|m|b)?\s*([a-z]{3,4})?$/i);
  if (!m) return null;
  const [, sign, digits, scale, code] = m;
  let unit = sign ? SIGNS[sign] : code ? code.toUpperCase() : "USD";
  if (unit === "USDC" || unit === "USDT") unit = "USD";
  if (!(unit in MONEY) && unit !== "SOL") return null;
  // With both marks, the last one is the decimal mark (1,234.56 or 1.234,56). With one kind, groups of three are thousands
  // (Rp 50.000, 2,000,000), and so is any mark in a money with no cents; otherwise it is the decimal mark (12,50 or 0.5).
  let clean = digits;
  const last = Math.max(digits.lastIndexOf("."), digits.lastIndexOf(","));
  if (digits.includes(".") && digits.includes(",")) clean = `${digits.slice(0, last).replace(/[.,]/g, "")}.${digits.slice(last + 1)}`;
  else if (WHOLE.has(unit) || /^\d{1,3}([.,]\d{3})+$/.test(digits)) clean = digits.replace(/[.,]/g, "");
  else clean = digits.replace(",", ".");
  let amount = Number(clean);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  amount *= scale === "k" ? 1e3 : scale === "m" ? 1e6 : scale === "b" ? 1e9 : 1;
  return { amount, unit };
}

/** Right click on a selected amount: what it is in the reader's money, in dollars and in SOL, as a notice. */
async function convertSelection(text) {
  const found = readAmount(text);
  if (!found) {
    notify(`c:x:${Date.now()}`, "Zolvy could not read an amount there", "Select a number with its money or SOL, like $25, 25 EUR, Rp 50.000 or 0.5 SOL.");
    return;
  }
  const { cur } = await settings();
  const r = await rates().catch(() => null);
  const usdcIn = (c) => (c === "USD" ? 1 : r?.rates?.[c]);
  const solUsd = r?.sol?.USD;
  if (!r || !solUsd) {
    notify(`c:x:${Date.now()}`, "The rates did not load", "Zolvy could not reach CoinGecko's rates just now. Try again in a moment.");
    return;
  }
  const usd = found.unit === "SOL" ? found.amount * solUsd : usdcIn(found.unit) ? found.amount / usdcIn(found.unit) : null;
  if (usd == null) return;
  const parts = [];
  const mine = cur && cur !== "USD" && cur !== found.unit && usdcIn(cur) ? fiat(usd * usdcIn(cur), cur) : null;
  if (mine) parts.push(mine);
  if (found.unit !== "USD") parts.push(fiat(usd, "USD"));
  if (found.unit !== "SOL") parts.push(`${(usd / solUsd).toLocaleString("en-US", { maximumSignificantDigits: 5 })} SOL`);
  const from = found.unit === "SOL" ? `${found.amount.toLocaleString("en-US", { maximumSignificantDigits: 8 })} SOL` : fiat(found.amount, found.unit);
  notify(`c:x:${Date.now()}`, `${from} is ${parts[0]}`, `${parts.slice(1).join(", ")}${parts.length > 1 ? ". " : ""}At CoinGecko's rate now. Powered by CoinGecko API.`);
}

const KEY = /(?<![1-9A-HJ-NP-Za-km-z])[1-9A-HJ-NP-Za-km-z]{32,44}(?![1-9A-HJ-NP-Za-km-z])/;
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "zolvy-convert") {
    void convertSelection(info.selectionText || "");
    return;
  }
  let text = info.selectionText || "";
  try {
    text += ` ${decodeURIComponent(info.linkUrl || "")}`;
  } catch {
    text += ` ${info.linkUrl || ""}`;
  }
  const address = text.match(KEY)?.[0];
  if (!address) {
    openZolvy("/scan", tab);
    return;
  }
  chrome.tabs.sendMessage(tab.id, { type: "open-panel", address }, (reply) => {
    if (chrome.runtime.lastError || !reply?.ok) openZolvy(`/t/${address}`, tab);
  });
});

// ---------------------------------------------------------------- messages from pages, the popup and the side panel
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type === "open") {
    openZolvy(String(message.path || "/"), sender.tab, reply);
    return true;
  }
  (async () => {
    try {
      switch (message?.type) {
        case "settings":
          return reply({ ok: true, settings: { ...(await settings()), ...(EDGE ? { openIn: "tab" } : {}) }, live, edge: EDGE });
        case "set-settings": {
          const patch = message.patch || {};
          if (patch.server) patch.server = String(patch.server).replace(/\/+$/, "");
          if ("wallet" in patch && patch.wallet && !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(patch.wallet)) return reply({ ok: false, error: "That is not a Solana address." });
          if ("cur" in patch && !(patch.cur in MONEY)) return reply({ ok: false, error: "That money is not supported." });
          await chrome.storage.sync.set(patch);
          live = null;
          return reply({ ok: true, settings: await settings() });
        }
        case "ping": {
          const t0 = Date.now();
          const { res, base } = await reach("/api/checks?addresses=", {}, 8_000);
          return reply({ ok: res.ok, server: base, ms: Date.now() - t0 });
        }
        case "connect": {
          // From the Extension page on a Zolvy site, after the reader pressed its button.
          const origin = String(message.origin || "");
          const allowed = ALLOWED.some((re) => re.test(origin)) || (await chrome.permissions.contains({ origins: [`${origin}/*`] }).catch(() => false));
          if (!allowed) return reply({ ok: false, error: "This address needs the browser's permission first. Paste it in the Zolvy Check popup under Settings." });
          // Any Zolvy other than the online one is a developer's own, so developer mode turns on with it.
          await chrome.storage.sync.set({ server: origin, dev: origin !== LIVE });
          live = null;
          return reply({ ok: true, server: origin });
        }
        case "check": {
          const items = await check(Array.isArray(message.addresses) ? message.addresses : [], Boolean(message.force));
          if (message.remember) await remember(items[0]);
          return reply({ ok: true, items, server: await current() });
        }
        case "token":
          return reply({ ok: true, data: await tokenFull(String(message.address)) });
        case "candles": {
          const { pool, token, tf } = message;
          const json = await remembered(`k:${pool}:${tf}`, 30_000, () => getJson(`/api/ohlcv?pool=${pool}&token=${token}&tf=${encodeURIComponent(tf)}`));
          return reply({ ok: true, candles: json.candles || [], size: json.size || tf, source: json.source || "pool" });
        }
        case "quote":
          return reply({ ok: true, quote: await quote({ address: String(message.address), side: message.side === "sell" ? "sell" : "buy", lamports: message.lamports, raw: message.raw }) });
        case "symbols":
          return reply({ ok: true, items: await tickers(Array.isArray(message.list) ? message.list : []) });
        case "balance":
          return reply({ ok: true, ...(await balance(message.mint && KEY.test(message.mint) ? message.mint : null, Boolean(message.fresh))) });
        case "wallet": {
          const json = await remembered(`w:${message.address}`, 5 * 60_000, () => getJson(`/api/wallet-report?address=${message.address}`));
          return reply({ ok: true, report: json.report });
        }
        case "pulse": {
          const json = await remembered(`p:${message.kind}`, 30_000, () => getJson(`/api/pulse?kind=${encodeURIComponent(message.kind || "trending")}`));
          return reply({ ok: true, rows: json.rows || [] });
        }
        case "suggest": {
          const q = String(message.q || "").trim().slice(0, 40);
          const json = await remembered(`s:${q.toLowerCase()}`, 60_000, () => getJson(`/api/suggest?q=${encodeURIComponent(q)}`));
          return reply({ ok: true, results: json.results || [] });
        }
        case "coin": {
          const json = await remembered(`coin:${message.id}`, 10 * 60_000, () => getJson(`/api/coin?id=${encodeURIComponent(message.id)}`));
          return reply({ ok: true, address: json?.kind === "token" && json.token?.address ? json.token.address : null });
        }
        case "money": {
          const { cur } = await settings();
          return reply({ ok: true, cur, per: await perUsd(cur) });
        }
        case "digest": {
          const { wallet } = await settings();
          if (!wallet) return reply({ ok: true, digest: null });
          return reply({ ok: true, digest: await remembered(`d:${wallet}`, 10 * 60_000, () => getJson(`/api/digest?address=${wallet}`)) });
        }
        case "permissions": {
          const { wallet } = await settings();
          if (!wallet) return reply({ ok: true, found: null });
          return reply({ ok: true, found: await remembered(`perm:${wallet}`, 5 * 60_000, () => getJson(`/api/permissions?owner=${wallet}`)) });
        }
        case "seen":
          await clearBadge();
          return reply({ ok: true });
        case "watch-all":
          return reply({ ok: true, watch: await watchlist() });
        case "watch-get":
          return reply({ ok: true, item: (await watchlist()).find((w) => w.address === message.address) || null });
        case "watch-toggle": {
          const item = message.item;
          const watch = await watchlist();
          const had = watch.some((w) => w.address === item.address);
          const next = had ? watch.filter((w) => w.address !== item.address) : [entry(item), ...watch].slice(0, 60);
          await saveWatch(next);
          return reply({ ok: true, item: had ? null : next[0] });
        }
        case "watch-set": {
          const watch = await watchlist();
          let w = watch.find((x) => x.address === message.item.address);
          if (!w) {
            w = entry(message.item);
            watch.unshift(w);
          }
          Object.assign(w, message.patch || {});
          await saveWatch(watch.slice(0, 60));
          return reply({ ok: true, item: w });
        }
        case "watch-remove": {
          await saveWatch((await watchlist()).filter((w) => w.address !== message.address));
          return reply({ ok: true });
        }
        default:
          return reply({ ok: false, error: "Unknown request." });
      }
    } catch (error) {
      reply({ ok: false, error: error instanceof Error ? error.message : "Something went wrong." });
    }
  })();
  return true; // the reply is sent after the await
});

// ---------------------------------------------------------------- Ask Zolvy, streamed one event at a time
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "ask") return;
  port.onMessage.addListener(async (message) => {
    const send = (event) => {
      try {
        port.postMessage(event);
      } catch {
        // The panel was closed while the answer was on its way.
      }
    };
    try {
      const { res } = await reach("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ turns: message.turns, wallet: message.wallet || null }) }, 90_000);
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        send({ type: "error", text: body?.error || `Zolvy answered ${res.status}.` });
        return send({ type: "end" });
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let cut;
        while ((cut = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, cut).trim();
          buffer = buffer.slice(cut + 1);
          if (line) {
            try {
              send(JSON.parse(line));
            } catch {
              // A broken line is skipped.
            }
          }
        }
      }
      if (buffer.trim()) {
        try {
          send(JSON.parse(buffer));
        } catch {
          // A broken last line is skipped.
        }
      }
      send({ type: "end" });
    } catch (error) {
      send({ type: "error", text: error instanceof Error ? error.message : "Zolvy could not be reached." });
      send({ type: "end" });
    }
  });
});
