// Zolvy Check popup: check an address or a name, the addresses on this page, the watchlist with
// alerts, what is trending, Ask Zolvy and the settings. Reads go through the background worker.
const UI = globalThis.ZolvyUI;
const { api, esc, usd, pct, tone, money, fiat, MARK, ICON } = UI;
document.head.insertAdjacentHTML("beforeend", `<style>${UI.CSS}</style>`);

const main = document.getElementById("main");
const LIVE = "https://zolvy-production.up.railway.app";
let settings = { server: LIVE, everywhere: true, auto: true, openIn: "side", off: {} };
let tab = "check";
let view = null;
let windowId = null;
let activeTab = null;
let edge = /\bEdg\//.test(navigator.userAgent);
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

chrome.windows.getCurrent().then((w) => (windowId = w.id));
chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => (activeTab = t || null));

/** Zolvy pages open in the side panel next to this tab, or in a new tab. */
UI.openHere = (path) => {
  chrome.storage.session.set({ sidePath: { path, at: Date.now() } });
  const inTab = () => chrome.tabs.create({ url: `${settings.server}${path}` }).then(() => window.close());
  if (!edge && settings.openIn !== "tab" && chrome.sidePanel?.open && windowId != null) {
    chrome.sidePanel.open({ windowId }).then(() => window.close(), inTab);
  } else {
    void inTab();
  }
};

const row = (r, right) => `<li><button class="lr" type="button" data-address="${esc(r.address)}">${r.image ? `<img class="av" src="${esc(r.image)}" alt="">` : `<span class="av"></span>`}<span class="grow"><b>${esc(r.symbol || UI.short(r.address))}</b><span class="sub">${r.sub ?? ""}</span></span><span class="r">${right ?? ""}</span></button></li>`;
const verdictTag = (v) => (v ? `<span class="tag ${esc(v.level)}">${MARK[v.level] || ""} ${esc(v.label)}</span><span class="sub" style="display:block">Risk ${esc(v.score)}</span>` : `<span class="wait"></span>`);

function showToken(address, startTab) {
  view?.destroy?.();
  main.innerHTML = "";
  const el = document.createElement("div");
  main.append(el);
  view = UI.mount(el, { address, back: () => draw(), tab: startTab });
}

// ---------------------------------------------------------------- Check
const TOOLS = [["/pay", "Get paid"], ["/remit", "Send money home"], ["/digest", "Your week"], ["/tax", "Tax report"], ["/save", "Savings plan"]];

/**
 * With a wallet saved in Settings, the top of Check shows its week (worth now in the reader's money and the 7 day change)
 * and whether any app can still move its tokens. Both come from Zolvy and are kept a few minutes.
 */
async function drawYou() {
  const box = document.getElementById("you");
  if (!box || !settings.wallet) return;
  box.innerHTML = `<div class="box"><span class="sk" style="height:18px;width:60%"></span><span class="sk" style="height:14px;margin-top:8px"></span></div>`;
  const [d, m, p] = await Promise.all([api("digest"), api("money"), api("permissions")]);
  if (!document.getElementById("you")) return;
  const dg = d.ok ? d.digest : null;
  if (!dg) {
    box.innerHTML = "";
    return;
  }
  const cur = m.ok && m.cur && m.per ? m.cur : "USD";
  const per = cur === "USD" ? 1 : m.per;
  const change = dg.valueUsd != null && dg.weekAgoUsd ? dg.valueUsd - dg.weekAgoUsd : null;
  const changeText = change == null ? "" : `${change >= 0 ? "+" : "\u2212"}${fiat(Math.abs(change) * per, cur)} (${pct((change / dg.weekAgoUsd) * 100)}) in 7 days`;
  const trades = dg.week ? dg.week.buys + dg.week.sells : 0;
  const perm = p.ok && p.found ? p.found.rows.length : null;
  box.innerHTML = `<div class="box">
    <div class="row" style="justify-content:space-between;align-items:baseline"><b>Your week</b><span class="sub">${esc(UI.short(settings.wallet))}</span></div>
    <div style="font-size:20px;font-weight:700;margin-top:4px">${esc(fiat(dg.valueUsd != null ? dg.valueUsd * per : null, cur))}</div>
    ${changeText ? `<div class="${tone(change)}" style="font-weight:600">${esc(changeText)}</div>` : ""}
    <p class="note" style="margin-top:6px">${trades ? `${trades} token trade${trades === 1 ? "" : "s"} this week.` : "No token trades this week."} ${perm == null ? "" : perm === 0 ? "No app can move your tokens." : `<b class="slow">${perm} app${perm === 1 ? "" : "s"} can still move your tokens.</b>`}</p>
    <div class="acts"><button class="btn alt" type="button" data-tool="/digest?address=${esc(settings.wallet)}">Read your week</button>${perm ? `<button class="btn alt" type="button" data-tool="/permissions">Check permissions</button>` : ""}</div>
  </div>`;
}

async function drawCheck() {
  main.innerHTML = `<div class="pane">
    <label class="lab" for="q" style="margin-top:0">Token or wallet address, or a name</label>
    <form id="qf" class="row"><input id="q" class="in" autocomplete="off" spellcheck="false" placeholder="Paste an address or type BONK"><button class="btn main" type="submit">Check</button></form>
    <p id="hint" class="note hint" hidden></p>
    <ul id="results" class="list results"></ul>
    <div id="you"></div>
    <div id="here"></div>
    <div id="recent"></div>
    <h3 class="sec">Money tools in Zolvy</h3>
    <div class="pills">${TOOLS.map(([path, name]) => `<button class="pp" type="button" data-tool="${path}">${name}</button>`).join("")}</div>
  </div>`;
  void drawYou();
  const q = document.getElementById("q");
  q.focus();
  let n = 0;
  q.addEventListener("input", async () => {
    const text = q.value.trim();
    const mine = ++n;
    document.getElementById("hint").hidden = true;
    if (!text || UI.isKey(text)) {
      document.getElementById("results").innerHTML = "";
      return;
    }
    const r = await api("suggest", { q: text });
    if (mine !== n) return;
    const list = (r.ok ? r.results : []).slice(0, 7);
    document.getElementById("results").innerHTML = list.length
      ? list.map((s) => `<li><button class="lr" type="button" data-pick="${esc(s.kind)}" data-id="${esc(s.id || "")}" data-address="${esc(s.address || "")}">${s.image ? `<img class="av" src="${esc(s.image)}" alt="">` : `<span class="av"></span>`}<span class="grow"><b>${esc(s.symbol)}</b><span class="sub">${esc(s.name)}</span></span>${ICON.chev}</button></li>`).join("")
      : r.ok ? `<li class="empty">Nothing found for "${esc(text)}".</li>` : `<li class="empty err">${esc(r.error)}</li>`;
  });
  document.getElementById("qf").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = q.value.trim();
    const key = UI.keysIn(text)[0] || (UI.isKey(text) ? text : null);
    if (key) return showToken(key);
    const first = document.querySelector("#results [data-pick]");
    if (first) return first.click();
    const hint = document.getElementById("hint");
    hint.hidden = false;
    hint.textContent = "Paste a Solana address (32 to 44 letters and numbers) or type part of a name.";
  });

  // The addresses on the page that is open, with their answers when already known.
  if (activeTab?.id != null) {
    chrome.tabs.sendMessage(activeTab.id, { type: "page-list" }, async (reply) => {
      if (chrome.runtime.lastError || !reply?.ok || !reply.items.length) return;
      const box = document.getElementById("here");
      if (!box) return;
      const addresses = reply.items.map((i) => i.address);
      box.innerHTML = `<h3 class="sec">On this page</h3><ul class="list">${addresses.map((a) => row({ address: a, sub: a === reply.page ? "The token this page is about" : "Found in the page" }, `<span class="wait"></span>`)).join("")}</ul>`;
      const r = await api("check", { addresses: addresses.slice(0, 12) });
      if (!r.ok || !document.getElementById("here")) return;
      box.querySelector("ul").innerHTML = r.items
        .map((it, i) => (it.found ? row({ address: addresses[i], symbol: it.symbol, image: it.image, sub: `${usd(it.price)} · <span class="${tone(it.change24h)}">${pct(it.change24h)}</span>` }, verdictTag(it.verdict)) : row({ address: addresses[i], sub: esc((UI.KIND[it.kind] || UI.KIND.unknown)[0]) }, "")))
        .join("");
    });
  }

  const { recent = [] } = await chrome.storage.local.get({ recent: [] });
  const box = document.getElementById("recent");
  if (box) {
    box.innerHTML = `<h3 class="sec">Checked lately</h3>${recent.length ? `<ul class="list">${recent.map((r) => row({ ...r, sub: UI.short(r.address) }, verdictTag(r.level ? { level: r.level, label: r.label, score: r.score } : null))).join("")}</ul>` : `<p class="empty">Nothing yet. Tokens you check show here.</p>`}`;
  }
}

// ---------------------------------------------------------------- Watchlist
async function drawWatch() {
  main.innerHTML = `<div class="pane"><div id="wl"><span class="sk" style="height:44px"></span><span class="sk" style="height:44px"></span></div></div>`;
  const r = await api("watch-all");
  const watch = r.ok ? r.watch : [];
  const box = document.getElementById("wl");
  if (!box) return;
  if (!watch.length) {
    box.innerHTML = `<p class="empty">Nothing watched yet. Tap the star on any token to follow it here. You can add price alerts and a notice when its answer changes.</p>`;
    return;
  }
  const paint = (items) => {
    box.innerHTML = `<ul class="list">${watch
      .map((w) => {
        const it = items?.find((i) => (i.query || i.address) === w.address);
        const alerts = [w.above != null ? `above ${fiat(w.above, w.cur || "USD")}` : "", w.below != null ? `below ${fiat(w.below, w.cur || "USD")}` : ""].filter(Boolean).join(", ");
        const sub = it?.found ? `${usd(it.price)} · <span class="${tone(it.change24h)}">${pct(it.change24h)}</span>${alerts ? ` · ${esc(alerts)}` : ""}` : alerts ? esc(`Alert ${alerts}`) : "";
        return row({ address: w.address, symbol: w.symbol, image: w.image, sub }, verdictTag(it?.found ? it.verdict : w.level ? { level: w.level, label: w.label, score: w.score } : null));
      })
      .join("")}</ul><p class="note">Alerts work while the browser is open. Tap a token to change its alerts.</p>`;
  };
  paint(null);
  const live = await api("check", { addresses: watch.map((w) => w.address) });
  if (document.getElementById("wl")) paint(live.ok ? live.items : null);
}

// ---------------------------------------------------------------- Trending
let only = false;
const trend = { rows: null, verdicts: new Map(), at: 0, loading: null };
/** Trending rows and their answers, kept for a minute so switching the filter is instant. */
function loadTrend() {
  if (trend.rows && Date.now() - trend.at < 60_000) return Promise.resolve();
  if (trend.loading) return trend.loading;
  trend.loading = (async () => {
    const r = await api("pulse", { kind: "trending" });
    if (!r.ok) throw new Error(r.error);
    trend.rows = r.rows.slice(0, 20);
    trend.verdicts = new Map();
    trend.at = Date.now();
    trend.checked = 0;
    paintTrend();
    for (let i = 0; i < trend.rows.length; i += 12) {
      const c = await api("check", { addresses: trend.rows.slice(i, i + 12).map((x) => x.address) });
      if (c.ok) for (const it of c.items) if (it.found) trend.verdicts.set(it.query || it.address, it.verdict);
      trend.checked = Math.min(trend.rows.length, i + 12);
      paintTrend();
    }
  })().finally(() => (trend.loading = null));
  return trend.loading;
}
function paintTrend() {
  const box = document.getElementById("tr");
  if (!box || !trend.rows) return;
  for (const b of document.querySelectorAll("[data-only]")) b.setAttribute("aria-pressed", String((b.dataset.only === "1") === only));
  const settled = trend.checked >= trend.rows.length;
  const shown = trend.rows.filter((x) => !only || trend.verdicts.get(x.address)?.level === "clear");
  const list = shown.map((x) => row({ ...x, sub: `${usd(x.price)} · <span class="${tone(x.h24)}">${pct(x.h24)}</span> · ${money(x.liquidity)} in pools` }, verdictTag(trend.verdicts.get(x.address)))).join("");
  if (only && !shown.length) {
    box.innerHTML = settled ? `<p class="empty">None of the trending tokens got Clear right now.</p>` : `<span class="sk" style="height:44px"></span><span class="sk" style="height:44px"></span>`;
    return;
  }
  box.innerHTML = `<ul class="list">${list}</ul>${only && !settled ? `<span class="sk" style="height:44px"></span>` : ""}<p class="note">Trending on Solana right now, from CoinGecko. Trending is not a reason to buy.</p>`;
}
async function drawTrend() {
  main.innerHTML = `<div class="pane"><div class="seg" role="group" aria-label="Show"><button class="pp" type="button" data-only="0" aria-pressed="${!only}">All trending</button><button class="pp" type="button" data-only="1" aria-pressed="${only}">Only Clear</button></div><div id="tr"><span class="sk" style="height:44px"></span><span class="sk" style="height:44px"></span><span class="sk" style="height:44px"></span></div></div>`;
  paintTrend();
  try {
    await loadTrend();
  } catch (error) {
    const box = document.getElementById("tr");
    if (box && !trend.rows) box.innerHTML = `<p class="empty err">${esc(error.message)}</p>`;
  }
}

// ---------------------------------------------------------------- Ask
function drawAsk() {
  main.innerHTML = `<div class="pane"></div>`;
  const box = document.createElement("div");
  main.firstElementChild.append(box);
  const c = UI.chat(box, {
    suggestions: ["What is trending on Solana that passes the checks?", "How is the crypto market today?", "How much BONK do I get for $20?", "How much SOL is 50 euros?"],
    onToken: (a) => showToken(a),
  });
  c.focus();
}

// ---------------------------------------------------------------- Settings
async function drawSet() {
  // Only real web pages get a switch of their own, not the new tab page or the browser's own pages.
  const host = /^https?:/.test(activeTab?.url || "") ? hostOf(activeTab.url) : null;
  const sw = (id, label, on, sub = "") => `<div class="sw"><span><span id="l-${id}">${label}</span>${sub ? `<span class="sub" style="display:block">${sub}</span>` : ""}</span><button class="switch" type="button" role="switch" aria-labelledby="l-${id}" aria-checked="${on}" data-sw="${id}"><i></i></button></div>`;
  // Developer mode is for people running their own Zolvy. Everyone else never sees an address to set.
  const dev = Boolean(settings.dev) || settings.server !== LIVE;
  main.innerHTML = `<div class="pane">
    <h3 class="sec" style="margin-top:0">Your wallet</h3>
    <form id="wf" class="row"><input id="wallet" class="in mono" autocomplete="off" spellcheck="false" placeholder="Your Solana wallet address" aria-label="Your Solana wallet address" value="${esc(settings.wallet || "")}"><button class="btn alt" type="submit">Save</button></form>
    <p id="wnote" class="note">Only the public address, to show your SOL and token balance in Trade, your week and whether any app can move your tokens. Opening Zolvy with your wallet connected fills it in by itself.</p>
    <h3 class="sec">Your money</h3>
    <select id="cur" class="in" aria-label="Your money">${Object.keys(UI.LOCALE).sort((a, b) => (a === "USD" ? -1 : b === "USD" ? 1 : 0)).map((c) => `<option value="${c}" ${c === (settings.cur || "USD") ? "selected" : ""}>${c}</option>`).join("")}</select>
    <p id="cnote" class="note">Prices in the token panel, price alerts and your week use this money, at CoinGecko's rate. Picking your money in Zolvy sets it here too.</p>
    <h3 class="sec">Where the Zolvy button shows</h3>
    ${sw("everywhere", "Next to every Solana address, on every site", settings.everywhere !== false, "Off: only on X, pump.fun, GMGN, DEX Screener, Birdeye and other token sites")}
    ${host ? sw("site", `On ${esc(host)}`, !settings.off?.[host]) : ""}
    ${sw("auto", "Check addresses as they come into view", settings.auto !== false, "Off: the button says Check until you tap it")}
    ${edge ? "" : `<h3 class="sec">Open Zolvy pages in</h3>
    <div class="pills" role="group" aria-label="Open Zolvy pages in"><button class="pp" type="button" data-open-in="side" aria-pressed="${settings.openIn !== "tab"}">The side panel</button><button class="pp" type="button" data-open-in="tab" aria-pressed="${settings.openIn === "tab"}">A new tab</button></div>`}
    <h3 class="sec">Developer mode</h3>
    ${sw("dev", "Use my own Zolvy", dev, "For people running Zolvy themselves. Off: answers come from Zolvy online, nothing to set up")}
    <div id="devbox" ${dev ? "" : "hidden"}>
      <label class="lab" for="server">Zolvy address</label>
      <form id="sf" class="row"><input id="server" class="in mono" autocomplete="off" spellcheck="false" value="${esc(settings.server)}"><button class="btn alt" type="submit">Save</button></form>
      <div class="pills"><button class="pp" type="button" data-server="${LIVE}">Zolvy online</button><button class="pp" type="button" data-server="http://localhost:3000">This computer</button></div>
      <p id="snote" class="note">An up.railway.app, vercel.app or trycloudflare.com address works without asking; any other asks the browser's permission once.</p>
    </div>
    <p class="foot">Zolvy Check ${esc(chrome.runtime.getManifest().version)}. It never asks for a wallet, a recovery phrase or a password, and it cannot sign or send anything. Answers come from Zolvy, <a href="https://www.coingecko.com/en/api/?utm_source=zolvy&utm_medium=referral" target="_blank" rel="noopener">powered by CoinGecko API</a>. Not advice.</p>
  </div>`;
  const save = async (patch) => {
    const r = await api("set-settings", { patch });
    if (r.ok) settings = r.settings;
    return r;
  };
  document.getElementById("cur").addEventListener("change", async (e) => {
    const r = await save({ cur: e.target.value });
    document.getElementById("cnote").textContent = r.ok ? `Saved. New price alerts are set in ${e.target.value}.` : r.error;
  });
  document.getElementById("wf").addEventListener("submit", async (e) => {
    e.preventDefault();
    const w = document.getElementById("wallet").value.trim();
    const note = document.getElementById("wnote");
    if (w && !UI.isKey(w)) {
      note.textContent = "That is not a Solana address. It is 32 to 44 letters and numbers.";
      return;
    }
    const r = await save({ wallet: w });
    note.textContent = r.ok ? (w ? `Saved. Trade shows the balance of ${UI.short(w)}.` : "Removed.") : r.error;
  });
  document.getElementById("sf").addEventListener("submit", async (e) => {
    e.preventDefault();
    await setServer(document.getElementById("server").value.trim());
  });
  async function setServer(text) {
    const note = document.getElementById("snote");
    let origin;
    try {
      origin = new URL(text).origin;
    } catch {
      note.textContent = "That is not a web address. It starts with http:// or https://";
      return;
    }
    const builtIn = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || /^https:\/\/[a-z0-9-]+\.(vercel\.app|trycloudflare\.com|up\.railway\.app)$/.test(origin);
    if (!builtIn) {
      const granted = await chrome.permissions.request({ origins: [`${origin}/*`] }).catch(() => false);
      if (!granted) {
        note.textContent = "The browser did not allow that address, so nothing changed.";
        return;
      }
    }
    await save({ server: origin });
    document.getElementById("server").value = origin;
    note.textContent = `Saved. Answers now come from ${origin}.`;
    void status();
  }
  main.querySelector(".pane").addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.server) return setServer(t.dataset.server);
    if (t.dataset.openIn) {
      await save({ openIn: t.dataset.openIn });
      for (const b of main.querySelectorAll("[data-open-in]")) b.setAttribute("aria-pressed", String(b === t));
      return;
    }
    const id = t.dataset.sw;
    if (!id) return;
    const next = t.getAttribute("aria-checked") !== "true";
    t.setAttribute("aria-checked", String(next));
    if (id === "everywhere") await save({ everywhere: next });
    if (id === "auto") await save({ auto: next });
    if (id === "dev") {
      // Turning it off always goes back to Zolvy online, so no hidden address is left behind.
      await save(next ? { dev: true } : { dev: false, server: LIVE });
      document.getElementById("devbox").hidden = !next;
      document.getElementById("server").value = settings.server;
      void status();
    }
    if (id === "site" && host) {
      const off = { ...(settings.off || {}) };
      if (next) delete off[host];
      else off[host] = true;
      await save({ off });
    }
  });
}

// ---------------------------------------------------------------- frame
async function status() {
  const el = document.getElementById("status");
  const r = await api("ping");
  const own = r.ok && r.server !== LIVE;
  el.innerHTML = r.ok
    ? `<span class="dotx on"></span>${own ? `Connected to ${esc(r.server.replace(/^https?:\/\//, ""))}` : "Connected to Zolvy"}`
    : `<span class="dotx off"></span>Zolvy is not answering right now. Try again in a moment.`;
}

function draw() {
  view?.destroy?.();
  view = null;
  for (const b of document.querySelectorAll(".tabs .tab")) b.setAttribute("aria-selected", String(b.dataset.tab === tab));
  if (tab === "check") return drawCheck();
  if (tab === "watch") return drawWatch();
  if (tab === "trend") return drawTrend();
  if (tab === "ask") return drawAsk();
  return drawSet();
}

document.querySelector(".tabs").addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab]");
  if (!t) return;
  tab = t.dataset.tab;
  draw();
});
main.addEventListener("click", async (e) => {
  const tool = e.target.closest("[data-tool]");
  if (tool && !tool.closest(".view")) return UI.openHere(tool.dataset.tool);
  const t = e.target.closest("[data-address],[data-pick],[data-only]");
  if (!t || t.closest(".view")) return;
  if (t.dataset.only != null) {
    only = t.dataset.only === "1";
    return paintTrend();
  }
  if (t.dataset.pick === "coin" && t.dataset.id) {
    t.querySelector(".sub").textContent = "Finding it on Solana";
    const r = await api("coin", { id: t.dataset.id });
    if (r.ok && r.address) return showToken(r.address);
    return UI.openHere(`/c/${t.dataset.id}`);
  }
  if (t.dataset.address) return showToken(t.dataset.address, tab === "watch" ? "more" : undefined);
});
document.getElementById("open-zolvy").addEventListener("click", () => UI.openHere("/"));

void api("seen");
(async () => {
  const r = await api("settings");
  if (r.ok) settings = r.settings;
  draw();
  void status();
})();
