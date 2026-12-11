// Zolvy Check, background worker. It is the only part that talks to Zolvy: pages never call Zolvy
// themselves, and no key of any kind is kept here. Zolvy's server holds the CoinGecko and AI keys
// and runs the checks. The worker also keeps the watchlist, sends alert notices and opens Zolvy in
// the side panel.

/** Edge keeps Copilot in the same sidebar as extension panels, so on Edge Zolvy always opens in a tab. */
const EDGE = /\bEdg\//.test(navigator.userAgent);
const LIVE = "https://zolvy-production.up.railway.app";
const LOCAL = "http://localhost:3000";
const DEFAULTS = { server: LIVE, everywhere: true, auto: true, openIn: EDGE ? "tab" : "side", off: {}, wallet: "", dev: false };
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
      const price = json?.prices?.[w.address]?.price;
      if (price == null) continue;
      if (w.above != null && price >= w.above) {
        notify(`p:${w.address}:${Date.now()}`, `${w.symbol} went above your price`, `It is at $${price} now. Your alert was $${w.above}.`);
        w.above = null;
        changed = true;
      }
      if (w.below != null && price <= w.below) {
        notify(`p:${w.address}:${Date.now()}`, `${w.symbol} fell below your price`, `It is at $${price} now. Your alert was $${w.below}.`);
        w.below = null;
        changed = true;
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
        }
        if (w.level !== item.verdict.level || w.score !== item.verdict.score) changed = true;
        Object.assign(w, { level: item.verdict.level, label: item.verdict.label, score: item.verdict.score });
      }
    }
  }
  if (changed) await chrome.storage.local.set({ watch });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "watch") void watchTick();
});
chrome.notifications.onClicked.addListener(async (id) => {
  const address = id.split(":")[1];
  if (address) chrome.tabs.create({ url: `${await current()}/t/${address}` });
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
  });
}
chrome.runtime.onInstalled.addListener(() => {
  addMenu();
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: false }).catch(() => {});
  void watchlist().then(saveWatch);
});
chrome.runtime.onStartup.addListener(() => void watchlist().then(saveWatch));

const KEY = /(?<![1-9A-HJ-NP-Za-km-z])[1-9A-HJ-NP-Za-km-z]{32,44}(?![1-9A-HJ-NP-Za-km-z])/;
chrome.contextMenus.onClicked.addListener((info, tab) => {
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
