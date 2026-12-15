// Zolvy Check on a web page. It puts a small Zolvy button next to every Solana address it finds (full
// or shortened like HXC3...pump), a pill on token pages of the sites it knows, and a Check button
// when an address is selected. A tap opens the Zolvy panel. Everything it draws lives in shadow roots,
// so the site's styles cannot reach it. It reads addresses and links from the page and nothing else.
(() => {
  if (window.__zolvyCheck || !globalThis.ZolvyUI) return;
  window.__zolvyCheck = true;
  const UI = globalThis.ZolvyUI;
  const { api } = UI;

  const B58 = "1-9A-HJ-NP-Za-km-z";
  const KEY_G = new RegExp(`(?<![${B58}])[${B58}]{32,44}(?![${B58}])`, "g");
  const SHORT = new RegExp(`(?<![${B58}])([${B58}]{3,8})(?:\\.{2,3}|\\u2026)([${B58}]{3,8})(?![${B58}])`); // slop-ignore: other sites shorten addresses with the ellipsis character
  const TOKEN_ENDING = /(pump|bonk|moon|boop|bags|daos)$/i;
  const TOKEN_LINK = new RegExp(`(?:pump\\.fun/(?:coin/)?|gmgn\\.ai/sol/token/(?:[a-z0-9]+_)?|/tokens?/|dexscreener\\.com/solana/|jup\\.ag/(?:swap/[^/-]+-|tokens/)|/meme/|/lp/)([${B58}]{32,44})`, "i");
  const MAX_CHIPS = 300;
  const MAX_AUTO = 40;
  /** Tickers like $NIO in posts. Not money ($852,000) and not part of a longer word. */
  const CASHTAG = /(?<![\w$])\$([A-Za-z][A-Za-z0-9]{1,11})(?![\w])/g;
  /** Money and the base coins, which a ticker button would only clutter. */
  const NOT_TICKERS = new Set(["SOL", "USD", "USDC", "USDT", "EUR", "GBP", "JPY", "IDR", "SGD", "AUD", "CAD"]);
  const MAX_TICKERS = 40;

  // A test page can name the site it stands in for. Real sites never set this.
  const TEST_HOSTS = { x: "x.com", pump: "pump.fun", gmgn: "gmgn.ai", coingecko: "www.coingecko.com", geckoterminal: "www.geckoterminal.com", solscan: "solscan.io", dexscreener: "dexscreener.com", any: "example.com" };
  const testSite = document.documentElement.dataset.zolvyTestSite;
  const HOST = (TEST_HOSTS[testSite] || location.hostname).replace(/^www\./, "");
  const on = (re) => re.test(HOST);
  /** Sites about tokens, where Zolvy shows even when "every site" is off. */
  const CRYPTO = /(^|\.)(x\.com|twitter\.com|pump\.fun|gmgn\.ai|solscan\.io|geckoterminal\.com|coingecko\.com|dexscreener\.com|birdeye\.so|birdeyeterminal\.com|axiom\.trade|tinyastro\.io|bullx\.io|jup\.ag|raydium\.io|dextools\.io|rugcheck\.xyz|solana\.fm|telegram\.org|discord\.com)$/;
  /** Where an address in a post is almost always a token. */
  const POSTS = /(^|\.)(x\.com|twitter\.com|telegram\.org|discord\.com)$/;

  /** A Solana contract a page links to on an explorer, such as a coin page's Contract row. */
  function contractInPage() {
    for (const a of document.querySelectorAll('a[href*="solscan.io/token/"], a[href*="geckoterminal.com/solana/tokens/"], a[href*="explorer.solana.com/address/"]')) {
      const k = UI.keysIn(a.getAttribute("href"))[0];
      if (k) return k;
    }
    return null;
  }

  /** The token (or pool) a page is about, from its address bar. CoinGecko pages name a coin instead. */
  function pageTarget() {
    const u = new URL(location.href);
    const p = u.pathname;
    const first = (re) => {
      const m = p.match(re)?.[1];
      return m && UI.isKey(m) && !UI.NOT_A_TOKEN.has(m) ? m : null;
    };
    const q = (name) => {
      const v = u.searchParams.get(name);
      return v && UI.isKey(v) && !UI.NOT_A_TOKEN.has(v) ? v : null;
    };
    if (on(/(^|\.)pump\.fun$/)) return { address: first(/\/coin\/([^/?#]+)/) };
    if (on(/(^|\.)gmgn\.ai$/)) return { address: first(/\/(?:sol|solana)\/token\/(?:[A-Za-z0-9]+_)?([^/?#]+)/i) };
    if (on(/(^|\.)solscan\.io$/)) return { address: first(/\/token\/([^/?#]+)/) };
    if (on(/(^|\.)geckoterminal\.com$/)) return { address: first(/\/solana\/(?:tokens|pools)\/([^/?#]+)/) };
    if (on(/(^|\.)coingecko\.com$/)) {
      // The page links its Solana contract to Solscan and GeckoTerminal. The name in the address bar is
      // not always CoinGecko's id for the coin (dogwifhat is dogwifcoin), so the link comes first.
      const coin = p.match(/^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?coins\/([a-z0-9-]+)\/?$/)?.[1] || null;
      return { coin, address: coin ? contractInPage() : null };
    }
    if (on(/(^|\.)dexscreener\.com$/)) return { address: first(/^\/solana\/([^/?#]+)/) };
    if (on(/(^|\.)birdeye(terminal)?\.(so|com)$/)) return { address: first(/\/token\/([^/?#]+)/) };
    if (on(/(^|\.)axiom\.trade$/)) return { address: first(/\/meme\/([^/?#]+)/) };
    if (on(/(^|\.)tinyastro\.io$/)) return { address: first(/\/lp\/([^/?#]+)/) };
    if (on(/(^|\.)bullx\.io$/)) return { address: q("address") };
    if (on(/(^|\.)jup\.ag$/)) return { address: first(/\/tokens\/([^/?#]+)/) || first(/\/swap\/[^/?#-]+-([^/?#]+)/) };
    if (on(/(^|\.)raydium\.io$/)) return { address: q("outputMint") || q("inputMint") };
    if (on(/(^|\.)dextools\.io$/)) return { address: first(/\/solana\/pair-explorer\/([^/?#]+)/) };
    if (on(/(^|\.)rugcheck\.xyz$/)) return { address: first(/\/tokens\/([^/?#]+)/) };
    if (on(/(^|\.)solana\.fm$/)) return { address: first(/\/address\/([^/?#]+)/) };
    return {};
  }

  // ---------------------------------------------------------------- the layer for the panel, pill and select button
  function shadowHost(tag, css) {
    const el = document.createElement(tag);
    el.style.cssText = "all:initial;";
    const root = el.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = css;
    const wrap = document.createElement("div");
    wrap.className = "zv";
    root.append(style, wrap);
    return { el, wrap };
  }
  /** Zolvy's layers go at the end of the body, which React 19 sites leave alone when they hydrate. */
  const attach = (el) => (document.body || document.documentElement).append(el);
  let layer = null;
  function getLayer() {
    if (!layer) {
      layer = shadowHost("zolvy-layer", UI.CSS);
      // Clicks in the layer stay in the layer, so the site never reacts to them.
      for (const type of ["pointerdown", "mousedown", "mouseup", "click", "keydown", "keyup", "keypress", "wheel", "touchstart"]) layer.el.addEventListener(type, (e) => e.stopPropagation());
    }
    if (!layer.el.isConnected) attach(layer.el);
    return layer;
  }

  // ---------------------------------------------------------------- answers
  const known = new Map(); // address -> item
  const chipsFor = new Map(); // address -> Set of chip records
  let queued = new Set();
  let timer = null;
  let autoCount = 0;

  function want(address) {
    if (known.has(address)) return paint(address);
    queued.add(address);
    for (const rec of chipsFor.get(address) || []) rec.state = "wait";
    paint(address);
    clearTimeout(timer);
    timer = setTimeout(flush, 120);
  }
  async function flush() {
    const batch = [...queued].slice(0, 12);
    queued = new Set([...queued].slice(12));
    if (queued.size) timer = setTimeout(flush, 120);
    if (!batch.length) return;
    const reply = await api("check", { addresses: batch });
    for (const address of batch) {
      const item = reply?.ok ? reply.items.find((i) => (i.query || i.address) === address) || { address, found: false, kind: "unknown" } : { address, error: reply?.error || "Zolvy did not answer." };
      settle(address, item);
    }
  }
  /** One answer arrived: from a batch or from the panel. A failure is not kept, so the next look tries again. */
  function settle(address, item) {
    if (item.error) known.delete(address);
    else known.set(address, item);
    for (const rec of chipsFor.get(address) || []) rec.state = item.error ? "error" : "done";
    if (item.error) failed.set(address, item);
    else failed.delete(address);
    paint(address);
    // A pool address answers for the token it trades, so buttons next to that token fill in too.
    if (item.found && item.address && item.address !== address && !known.has(item.address)) settle(item.address, { ...item, query: item.address, via: null });
    if (address === page.address) placeTitle();
  }
  const failed = new Map();
  function paint(address) {
    const item = known.get(address) || failed.get(address) || null;
    const set = chipsFor.get(address);
    if (set) {
      for (const rec of set) {
        if (!rec.el.isConnected) {
          set.delete(rec);
          continue;
        }
        setLabel(rec, UI.chipLabel(rec.state === "idle" ? null : item, rec.state === "idle"));
      }
    }
    if (pillFor === address && pill) pill.wrap.querySelector(".t").innerHTML = UI.pillLabel(item);
  }

  // ---------------------------------------------------------------- panels: as many as the reader opens
  // A panel stays until the reader closes it with its close button (or Escape while using it). It moves by its top
  // bar, minimizes to that bar, and a tap on any part brings it to the front.
  const panels = []; // { el, address, view, min }
  const MAX_PANELS = 8;
  let zTop = 2147483000;
  const front = (p) => (p.el.style.zIndex = String(++zTop));
  function closePanel(p) {
    const i = panels.indexOf(p);
    if (i < 0) return;
    panels.splice(i, 1);
    p.view?.destroy();
    p.el.remove();
  }
  const closeAll = () => [...panels].forEach(closePanel);
  /** Keeps a panel reachable: at least its top bar on screen, never taller than the room below its top. */
  function fit(p) {
    const el = p.el;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.min(Math.max(120 - r.width, r.left), vw - 120);
    const top = Math.min(Math.max(4, r.top), vh - 56);
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.style.bottom = "auto";
    el.style.maxHeight = `${Math.round(Math.max(180, Math.min(660, vh - top - 8)))}px`;
  }
  function setMin(p, on) {
    p.min = on;
    p.el.classList.toggle("min", on);
    if (!on) fit(p);
  }
  function place(el, rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(392, vw - 16);
    el.style.left = `${Math.round(Math.min(Math.max(8, rect.left), vw - width - 8))}px`;
    const below = vh - rect.bottom - 16;
    const above = rect.top - 16;
    if (below >= 440 || below >= above) {
      el.style.top = `${Math.round(Math.min(rect.bottom + 8, vh - 268))}px`;
      el.style.bottom = "auto";
      el.style.maxHeight = `${Math.round(Math.max(260, Math.min(660, below)))}px`;
    } else {
      el.style.bottom = `${Math.round(vh - rect.top + 8)}px`;
      el.style.top = "auto";
      el.style.maxHeight = `${Math.round(Math.min(660, above))}px`;
    }
  }
  /** Moves a panel with the pointer while its top bar is held. Buttons in the bar still work as buttons. */
  function startDrag(p, e) {
    const bar = e.target.closest?.(".hd");
    if (e.button !== 0 || !bar || e.target.closest("button, a, input, textarea, select")) return;
    e.preventDefault();
    const el = p.el;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    el.style.top = `${Math.round(r.top)}px`;
    el.style.bottom = "auto";
    el.classList.add("dragging");
    try {
      bar.setPointerCapture(e.pointerId);
    } catch {
      // Capture is a nicety. Without it the panel still follows while the pointer is over it.
    }
    const move = (ev) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = Math.min(Math.max(120 - r.width, ev.clientX - dx), vw - 120);
      const top = Math.min(Math.max(4, ev.clientY - dy), vh - 56);
      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
      el.style.maxHeight = `${Math.round(Math.max(180, Math.min(660, vh - top - 8)))}px`;
    };
    const up = () => {
      el.classList.remove("dragging");
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", up);
      bar.removeEventListener("pointercancel", up);
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
    bar.addEventListener("pointercancel", up);
  }
  /** Opens the panel for an address, or brings back the one already open for it. */
  function openPanel(address, rect, tab, extra = {}) {
    const open = panels.find((p) => p.address === address);
    if (open) {
      setMin(open, false);
      front(open);
      return open;
    }
    if (panels.length >= MAX_PANELS) closePanel(panels[0]);
    const L = getLayer();
    const el = document.createElement("div");
    el.className = "panel";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Zolvy check");
    L.wrap.append(el);
    place(el, rect);
    // A new panel never lands exactly on top of another one.
    for (let i = 0; i < 12; i++) {
      const r = el.getBoundingClientRect();
      if (!panels.some((o) => { const q = o.el.getBoundingClientRect(); return Math.abs(q.left - r.left) < 24 && Math.abs(q.top - r.top) < 24; })) break;
      el.style.left = `${Math.round(Math.min(r.left + 28, window.innerWidth - 140))}px`;
      el.style.top = `${Math.round(Math.min(r.top + 28, window.innerHeight - 120))}px`;
      el.style.bottom = "auto";
    }
    const p = { el, address, view: null, min: false };
    p.view = UI.mount(el, { address, item: extra.item || known.get(address) || null, note: extra.note || null, close: () => closePanel(p), minimize: () => setMin(p, !p.min), onItem: (a, item) => settle(a, item), tab });
    panels.push(p);
    front(p);
    el.addEventListener("pointerdown", (e) => {
      front(p);
      startDrag(p, e);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePanel(p);
    });
    return p;
  }
  const rectOf = (node) => (node?.getBoundingClientRect ? node.getBoundingClientRect() : { left: window.innerWidth - 410, right: window.innerWidth - 18, top: 72, bottom: 72 });
  window.addEventListener("resize", () => panels.forEach(fit));

  // A tap outside only hides the select button. Panels stay until the reader closes them.
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (sel && !e.composedPath().some((n) => n?.nodeName === "ZOLVY-CHIP" || n?.nodeName === "ZOLVY-LAYER")) hideSelect();
    },
    true,
  );

  // ---------------------------------------------------------------- the small button next to an address
  let sheet = null;
  const chipOf = new WeakMap(); // host element -> record
  const textChips = new WeakMap(); // text node -> records added for it
  const seenKeys = new Set();
  let chips = 0;
  let mode = { chips: false, auto: true };

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        const rec = chipOf.get(e.target);
        if (!rec || rec.state !== "idle") continue;
        if (!rec.address && rec.symbol) {
          if (mode.auto && tickerCount < MAX_TICKERS) {
            tickerCount++;
            wantTicker(rec.symbol);
          }
          continue;
        }
        if (mode.auto && autoCount < MAX_AUTO && (rec.tokenish || seenKeys.size <= 12)) {
          autoCount++;
          want(rec.address);
        }
      }
    },
    { rootMargin: "120px" },
  );

  function makeChip(address, tokenish, symbol = null) {
    const el = document.createElement("zolvy-chip");
    el.style.cssText = "all:initial;display:inline;";
    el.dataset.address = address || "";
    if (symbol) el.dataset.symbol = symbol;
    const root = el.attachShadow({ mode: "open" });
    try {
      if (!sheet) {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(UI.CHIP_CSS);
      }
      root.adoptedStyleSheets = [sheet];
    } catch {
      const style = document.createElement("style");
      style.textContent = UI.CHIP_CSS;
      root.append(style);
    }
    const wrap = document.createElement("span");
    wrap.className = "zv";
    wrap.innerHTML = `<button class="chip" type="button" title="Check on Zolvy" aria-label="Check ${UI.esc(symbol ? `$${symbol}` : UI.short(address))} on Zolvy">${UI.LOGO}<span class="t"></span></button>`;
    root.append(wrap);
    const btn = wrap.firstElementChild;
    const rec = { el, address, symbol, tokenish, t: btn.querySelector(".t"), state: address && known.has(address) ? "done" : address && queued.has(address) ? "wait" : "idle" };
    // The site never sees a tap on the button, so a row or a link around it does not fire.
    for (const type of ["pointerdown", "mousedown", "mouseup", "pointerup", "touchstart", "touchend", "dblclick", "click"]) {
      el.addEventListener(type, (e) => {
        e.stopPropagation();
        if (type === "click" || type === "mousedown") e.preventDefault();
      });
    }
    btn.addEventListener("click", async () => {
      if (rec.address) {
        if (rec.state === "idle") rec.state = "wait";
        return openPanel(rec.address, btn.getBoundingClientRect(), undefined, { note: noteFor(rec.symbol) });
      }
      // A ticker not matched yet is matched first, then its panel opens.
      if (!tickers.has(rec.symbol)) {
        setLabel(rec, UI.chipLabel(null, false));
        await new Promise((resolve) => wantTicker(rec.symbol, resolve));
      }
      const info = tickers.get(rec.symbol);
      if (info?.address) return openPanel(info.address, btn.getBoundingClientRect(), undefined, { note: noteFor(rec.symbol) });
      openPanel(`$${rec.symbol}`, btn.getBoundingClientRect(), undefined, { item: { found: false, kind: info?.elsewhere ? "elsewhere" : "nosymbol", symbol: rec.symbol, name: info?.name ?? null, coinId: info?.coinId ?? null } });
    });
    chipOf.set(el, rec);
    if (address) {
      if (!chipsFor.has(address)) chipsFor.set(address, new Set());
      chipsFor.get(address).add(rec);
      setLabel(rec, UI.chipLabel(rec.state === "idle" ? null : known.get(address) || null, rec.state === "idle"));
    } else {
      if (!tickerChips.has(symbol)) tickerChips.set(symbol, new Set());
      tickerChips.get(symbol).add(rec);
      setLabel(rec, UI.chipLabel(null, true));
      if (tickers.has(symbol)) setTimeout(() => applyTicker(symbol), 0);
    }
    return rec;
  }

  /** A button that sits at the end of a sentence names its ticker, so several in one post stay apart. */
  function setLabel(rec, html) {
    rec.t.innerHTML = (rec.named ? `<span class="n" style="margin:0 3px 0 0">$${UI.esc(rec.symbol)}</span>` : "") + html;
  }

  // ---------------------------------------------------------------- tickers like $NIO, matched to a Solana token
  const tickersOn = POSTS.test(HOST);
  const tickers = new Map(); // symbol -> what it stands for
  const tickerChips = new Map(); // symbol -> Set of chip records still waiting for it
  let tickerCount = 0;
  let tickerQueue = new Map(); // symbol -> callbacks
  let tickerTimer = null;
  function wantTicker(symbol, done = null) {
    if (tickers.has(symbol)) return done?.();
    if (!tickerQueue.has(symbol)) tickerQueue.set(symbol, []);
    if (done) tickerQueue.get(symbol).push(done);
    for (const rec of tickerChips.get(symbol) || []) {
      rec.state = "wait";
      setLabel(rec, UI.chipLabel(null, false));
    }
    clearTimeout(tickerTimer);
    tickerTimer = setTimeout(flushTickers, 150);
  }
  async function flushTickers() {
    const batch = [...tickerQueue.entries()].slice(0, 20);
    for (const [symbol] of batch) tickerQueue.delete(symbol);
    if (tickerQueue.size) tickerTimer = setTimeout(flushTickers, 150);
    if (!batch.length) return;
    const reply = await api("symbols", { list: batch.map(([symbol]) => symbol) });
    for (const [symbol, callbacks] of batch) {
      const info = reply?.ok ? reply.items.find((i) => i.symbol === symbol) || { symbol, address: null } : null;
      if (info) {
        tickers.set(symbol, info);
        applyTicker(symbol);
      } else {
        for (const rec of tickerChips.get(symbol) || []) {
          rec.state = "idle";
          setLabel(rec, `<span class="none">Offline</span>`);
        }
      }
      for (const fn of callbacks) fn();
    }
  }
  /** A matched ticker's buttons become buttons for its token; the rest say why there is none. */
  function applyTicker(symbol) {
    const info = tickers.get(symbol);
    const set = tickerChips.get(symbol);
    if (!info || !set) return;
    for (const rec of set) {
      if (info.address) {
        rec.address = info.address;
        rec.el.dataset.address = info.address;
        if (!chipsFor.has(info.address)) chipsFor.set(info.address, new Set());
        chipsFor.get(info.address).add(rec);
        rec.state = known.has(info.address) ? "done" : "wait";
      } else {
        rec.state = "none";
        setLabel(rec, UI.chipLabel({ found: false, kind: info.elsewhere ? "elsewhere" : "nosymbol" }, false));
      }
    }
    tickerChips.delete(symbol);
    if (info.address) want(info.address);
  }
  /** How a ticker was matched, shown at the top of its panel. */
  function noteFor(symbol) {
    const info = symbol ? tickers.get(symbol) : null;
    if (!info?.address) return null;
    if (info.source === "coingecko") return `$${symbol} was matched by its ticker to the token CoinGecko lists for ${info.name}.`;
    const others = info.sameSymbol ? ` ${info.sameSymbol} other Solana token${info.sameSymbol > 1 ? "s use" : " uses"} this ticker, so compare the address.` : "";
    return `$${symbol} was matched by its ticker to the ${symbol} token with the most money in its pools.${others}`;
  }
  function addTicker(node, symbol) {
    if (chips >= MAX_CHIPS) return;
    const spot = spotFor(node);
    for (let sib = spot.nextSibling, i = 0; sib && i < 4; sib = sib.nextSibling, i++) {
      if (sib.nodeName === "ZOLVY-CHIP" && sib.dataset.symbol === symbol) return;
    }
    const rec = makeChip(null, true, symbol);
    rec.named = spot === node && !/^\s*\$\w+\W{0,2}\s*$/.test(node.nodeValue);
    if (rec.named) setLabel(rec, UI.chipLabel(null, true));
    spot.after(rec.el);
    chips++;
    if (node.nodeType === 3) {
      if (!textChips.has(node)) textChips.set(node, []);
      textChips.get(node).push(rec);
    }
    if (rec.state === "idle") io.observe(rec.el);
  }

  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION", "TITLE", "CANVAS", "IFRAME", "HEAD", "TEMPLATE", "ZOLVY-CHIP", "ZOLVY-LAYER"]);
  function usable(node) {
    const v = node.nodeValue;
    if (!v || v.length > 20_000 || (v.length < 7 && !(tickersOn && v.includes("$")))) return false;
    const p = node.parentElement;
    if (!p || SKIP.has(p.nodeName) || p.isContentEditable) return false;
    return !p.closest("zolvy-chip, zolvy-layer, svg, [contenteditable='true'], [contenteditable='']");
  }
  /** After a small link or button the address sits in, so the tap does not open the link. Otherwise right after the text. */
  function spotFor(node) {
    const box = node.parentElement?.closest("a, button, [role='button'], [role='link']");
    if (box && (box.textContent || "").trim().length <= 90 && box.parentElement) return box;
    return node;
  }
  function addChip(node, address, tokenish) {
    if (chips >= MAX_CHIPS) return;
    seenKeys.add(address);
    const spot = spotFor(node);
    for (let sib = spot.nextSibling, i = 0; sib && i < 4; sib = sib.nextSibling, i++) {
      if (sib.nodeName === "ZOLVY-CHIP" && sib.dataset.address === address) return;
    }
    const rec = makeChip(address, tokenish);
    spot.after(rec.el);
    chips++;
    if (node.nodeType === 3) {
      if (!textChips.has(node)) textChips.set(node, []);
      textChips.get(node).push(rec);
    }
    if (rec.state === "idle") io.observe(rec.el);
  }

  /** A shortened address (HXC3...pump) is matched to the full one in the attributes around it or on the page. */
  function fullFor(node, pre, suf) {
    const fits = (k) => k.startsWith(pre) && k.endsWith(suf) && UI.isKey(k) && !UI.NOT_A_TOKEN.has(k);
    let el = node.parentElement;
    for (let level = 0; el && level < 4; level++, el = el.parentElement) {
      const els = [el, ...[...el.querySelectorAll("[href],[title],[data-address],[data-mint],[data-clipboard-text],[data-token],[aria-label],[value]")].slice(0, 40)];
      for (const e of els) {
        for (const attr of e.attributes) {
          if (attr.value.length < 32 || attr.value.length > 600) continue;
          for (const k of attr.value.match(KEY_G) || []) if (fits(k)) return k;
        }
      }
    }
    for (const k of [page.address, ...seenKeys]) if (k && fits(k)) return k;
    return null;
  }

  const done = new WeakMap(); // text node -> the text it had when it was read
  function readText(node) {
    const text = node.nodeValue;
    if (done.get(node) === text) return;
    done.set(node, text);
    // The text changed under an earlier button: that button goes, a new one comes if it still applies.
    for (const rec of textChips.get(node) || []) {
      if (rec.symbol ? !text.toUpperCase().includes(`$${rec.symbol}`) : !text.includes(rec.address)) {
        rec.el.remove();
        chips--;
      }
    }
    textChips.delete(node);
    if (tickersOn && text.includes("$")) {
      const seen = new Set();
      for (const m of text.matchAll(CASHTAG)) {
        const symbol = m[1].toUpperCase();
        if (NOT_TICKERS.has(symbol) || seen.has(symbol) || seen.size >= 4) continue;
        seen.add(symbol);
        addTicker(node, symbol);
      }
    }
    const keys = UI.keysIn(text);
    if (keys.length) {
      for (const k of keys.slice(0, 4)) addChip(node, k, POSTS.test(HOST) || TOKEN_ENDING.test(k) || k === page.address);
      return;
    }
    if (text.length <= 48) {
      const m = text.match(SHORT);
      if (m) {
        const k = fullFor(node, m[1], m[2]);
        if (k) addChip(node, k, true);
        else if (unmatched.size < 200) unmatched.add(node);
      }
    }
  }
  /** Shortened addresses whose full form was not on the page yet. They are tried again as new ones turn up. */
  const unmatched = new Set();
  let keysSeen = 0;
  function retryShort() {
    if (seenKeys.size === keysSeen) return;
    keysSeen = seenKeys.size;
    for (const node of unmatched) {
      if (!node.isConnected) {
        unmatched.delete(node);
        continue;
      }
      const m = node.nodeValue.match(SHORT);
      const k = m && fullFor(node, m[1], m[2]);
      if (k) {
        addChip(node, k, true);
        unmatched.delete(node);
      }
    }
  }
  function readLinks(list) {
    for (const a of list) {
      const text = (a.textContent || "").trim();
      if (!text || text.length > 90) continue;
      // Links written out as an address, like pump.fun/coin/7jHG... on X, where the address is split over
      // several pieces of text. Rows of a table, with long text, are left alone.
      if (!/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}\//i.test(text) && !SHORT.test(text) && !UI.keysIn(text).length) continue;
      let hay = `${a.getAttribute("href") || ""} ${text} ${a.title || ""}`;
      try {
        hay = decodeURIComponent(hay);
      } catch {
        // Kept as it is.
      }
      const k = hay.match(TOKEN_LINK)?.[1];
      if (k && UI.isKey(k) && !UI.NOT_A_TOKEN.has(k)) {
        seenKeys.add(k);
        const spot = a;
        let has = false;
        for (let sib = spot.nextSibling, i = 0; sib && i < 4; sib = sib.nextSibling, i++) if (sib.nodeName === "ZOLVY-CHIP" && sib.dataset.address === k) has = true;
        if (!has && chips < MAX_CHIPS && a.parentElement) {
          const rec = makeChip(k, true);
          a.after(rec.el);
          chips++;
          if (rec.state === "idle") io.observe(rec.el);
        }
      }
    }
  }
  function scan(node) {
    if (!mode.chips || !node?.isConnected) return;
    if (node.nodeType === 3) {
      if (usable(node)) readText(node);
      return;
    }
    if (node.nodeType !== 1 || SKIP.has(node.nodeName)) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (usable(t) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    for (let t = walker.nextNode(); t; t = walker.nextNode()) readText(t);
    readLinks(node.nodeName === "A" ? [node] : node.querySelectorAll("a[href]"));
  }

  let pending = new Set();
  let scheduled = false;
  const watcher = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "characterData") pending.add(m.target);
      else for (const n of m.addedNodes) if (n.nodeName !== "ZOLVY-CHIP" && n.nodeName !== "ZOLVY-LAYER") pending.add(n);
    }
    if (scheduled || !pending.size) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      const nodes = [...pending];
      pending = new Set();
      for (const n of nodes) scan(n);
      retryShort();
    }, 250);
  });

  // ---------------------------------------------------------------- the page's own token: a pill
  let page = { address: null };
  let pill = null;
  let pillFor = null;
  const dismissed = new Set();
  function showPill(address) {
    if (pillFor === address && pill?.el.isConnected) return;
    pill?.el.remove();
    pill = null;
    pillFor = address;
    if (!address || dismissed.has(address)) return;
    pill = shadowHost("zolvy-layer", UI.CSS);
    pill.el.dataset.pill = "1";
    pill.wrap.innerHTML = `<div class="pill"><button class="go" type="button" aria-label="Zolvy check for this token">${UI.LOGO}<span class="t"></span></button><button class="x" type="button" aria-label="Hide on this token">${UI.ICON.x}</button></div>`;
    for (const type of ["pointerdown", "mousedown", "click"]) pill.el.addEventListener(type, (e) => e.stopPropagation());
    attach(pill.el);
    const go = pill.wrap.querySelector(".go");
    pill.wrap.querySelector(".x").addEventListener("click", () => {
      dismissed.add(address);
      pill?.el.remove();
      pill = null;
    });
    go.addEventListener("click", () => {
      if (failed.has(address)) {
        failed.delete(address);
        want(address);
      }
      openPanel(address, go.getBoundingClientRect());
    });
    paint(address);
    want(address);
  }
  // ---------------------------------------------------------------- the token's name on its own page
  let title = null; // { el, address }
  /** The token's name or symbol where its page shows it large, near the top. */
  function titleText(item) {
    const want = new Set([item.symbol, item.name].filter(Boolean).map((x) => String(x).trim().toLowerCase()));
    let best = null;
    let bestScore = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.nodeValue.trim().toLowerCase();
      if (!t || t.length > 60 || !want.has(t)) continue;
      const p = n.parentElement;
      if (!p || SKIP.has(p.nodeName) || p.closest("zolvy-chip, zolvy-layer")) continue;
      const r = p.getBoundingClientRect();
      if (!r.width || !r.height || r.top + window.scrollY > 760) continue;
      const cs = getComputedStyle(p);
      const size = parseFloat(cs.fontSize) || 0;
      if (size < 13 || cs.visibility === "hidden") continue;
      const score = size * ((parseInt(cs.fontWeight, 10) || 400) >= 600 ? 1.5 : 1) * (p.closest("h1, h2") ? 2 : 1);
      if (score > bestScore) {
        best = n;
        bestScore = score;
      }
    }
    return best;
  }
  function placeTitle() {
    const item = page.address ? known.get(page.address) : null;
    if (!item?.found || !document.body) return;
    if (title?.el.isConnected && title.address === item.address) return;
    title?.el.remove();
    title = null;
    const node = titleText(item);
    if (!node) return;
    const rec = makeChip(item.address, true);
    rec.el.dataset.title = "1";
    outsideClip(spotFor(node)).after(rec.el);
    title = { el: rec.el, address: item.address };
  }

  /**
   * A name cut short with dots (GeckoTerminal's "PREDICT" and an ellipsis) hides anything placed inside its box, so the button goes
   * right after the nearest box that cuts it. Only boxes that hold little more than the name are looked at.
   */
  function outsideClip(spot) {
    let target = spot;
    let el = spot.nodeType === 1 ? spot : spot.parentElement;
    for (let i = 0; el && el !== document.body && i < 4; i++, el = el.parentElement) {
      if ((el.textContent || "").trim().length > 60) break;
      const cs = getComputedStyle(el);
      if (cs.textOverflow === "ellipsis" || cs.overflowX !== "visible") return el;
    }
    return target;
  }

  let pageTries = 0;
  async function readPage() {
    title?.el.remove();
    title = null;
    const target = pageTarget();
    if (target.coin && !target.address) {
      const reply = await api("coin", { id: target.coin });
      target.address = reply?.ok ? reply.address : null;
      // The contract row can arrive after the page: look again for a little while.
      if (!target.address && pageTries++ < 6) setTimeout(() => void readPage(), 1500);
    }
    page = { address: target.address || null };
    showPill(page.address);
  }

  // ---------------------------------------------------------------- selected text: a Check button
  let sel = null;
  function hideSelect() {
    sel?.remove();
    sel = null;
  }
  function showSelect() {
    const s = window.getSelection();
    const text = s?.toString() || "";
    if (!text.trim() || text.length > 3000 || !s.rangeCount) return hideSelect();
    const key = UI.keysIn(text)[0];
    if (!key) return hideSelect();
    const r = s.getRangeAt(0).getBoundingClientRect();
    if (!r.width && !r.height) return hideSelect();
    hideSelect();
    const L = getLayer();
    sel = document.createElement("button");
    sel.className = "selbtn";
    sel.type = "button";
    sel.innerHTML = `${UI.LOGO}Check on Zolvy`;
    sel.style.left = `${Math.round(Math.min(Math.max(8, r.right - 60), window.innerWidth - 160))}px`;
    sel.style.top = `${Math.round(r.bottom + 40 > window.innerHeight ? r.top - 40 : r.bottom + 8)}px`;
    sel.addEventListener("click", () => {
      hideSelect();
      openPanel(key, r);
    });
    L.wrap.append(sel);
  }

  // ---------------------------------------------------------------- right click and the popup
  chrome.runtime.onMessage.addListener((message, _sender, reply) => {
    // The toolbar popup lists the addresses found on this page, with answers already known.
    if (message?.type === "page-list") {
      const list = [...new Set([page.address, ...seenKeys].filter(Boolean))].slice(0, 30);
      reply({ ok: true, page: page.address, items: list.map((a) => ({ address: a, item: known.get(a) || null })) });
      return;
    }
    if (message?.type !== "open-panel" || !UI.isKey(message.address)) return;
    const s = window.getSelection();
    const r = s?.rangeCount ? s.getRangeAt(0).getBoundingClientRect() : null;
    openPanel(message.address, r && (r.width || r.height) ? r : rectOf(null));
    reply({ ok: true });
  });

  // ---------------------------------------------------------------- Zolvy's own site
  if (document.querySelector('meta[name="application-name"][content="Zolvy"]')) {
    const html = document.documentElement;
    html.dataset.zolvyCheck = chrome.runtime.getManifest().version;
    api("settings").then((r) => {
      if (r?.ok) html.dataset.zolvyCheckServer = r.settings.server;
    });
    // The wallet connected in Zolvy, by its public address only, so the Trade tab can show its balance.
    let lastWallet = null;
    const keepWallet = () => {
      const w = html.dataset.zolvyWallet;
      if (!w || w === lastWallet || !UI.isKey(w)) return;
      lastWallet = w;
      void api("set-settings", { patch: { wallet: w } });
    };
    keepWallet();
    new MutationObserver(keepWallet).observe(html, { attributes: true, attributeFilter: ["data-zolvy-wallet"] });
    // The money picked in Zolvy (Settings, or Show in), so prices and alerts in the extension use it too.
    let lastMoney = null;
    const keepMoney = () => {
      const m = html.dataset.zolvyMoney;
      if (!m || m === lastMoney || !/^[A-Z]{3}$/.test(m)) return;
      lastMoney = m;
      void api("set-settings", { patch: { cur: m } });
    };
    keepMoney();
    new MutationObserver(keepMoney).observe(html, { attributes: true, attributeFilter: ["data-zolvy-money"] });
    document.addEventListener("click", async (e) => {
      const button = e.target.closest?.("[data-zolvy-connect]");
      if (!button) return;
      const r = await api("connect", { origin: location.origin });
      if (r?.ok) html.dataset.zolvyCheckServer = r.server;
      else html.dataset.zolvyCheckError = r?.error || "That did not work.";
    });
    return;
  }

  // ---------------------------------------------------------------- start and stop
  let started = false;
  let lastUrl = location.href;
  let urlTimer = null;
  function onMouseUp(e) {
    if (layer && e.composedPath().includes(layer.el)) return;
    setTimeout(showSelect, 10);
  }
  /** Load, then a moment more: sites built with React finish hydrating before Zolvy adds anything. */
  const settled = new Promise((resolve) => {
    const go = () => setTimeout(resolve, 800);
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
  });
  let turn = 0;
  async function start(next) {
    const mine = ++turn;
    await settled;
    if (mine !== turn) return;
    mode = next;
    if (!started) {
      started = true;
      void readPage();
      document.addEventListener("mouseup", onMouseUp, true);
      window.addEventListener("scroll", hideSelect, { capture: true, passive: true });
      urlTimer = setInterval(() => {
        // Sites that redraw the whole page can drop what Zolvy added. It is put back.
        if (pill && !pill.el.isConnected) attach(pill.el);
        if (panels.length && layer && !layer.el.isConnected) attach(layer.el);
        if (page.address && known.get(page.address)?.found && !title?.el.isConnected) placeTitle();
        if (location.href === lastUrl) return;
        lastUrl = location.href;
        pageTries = 0;
        void readPage();
      }, 800);
    }
    if (mode.chips && document.body) {
      scan(document.body);
      retryShort();
      watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
    } else {
      watcher.disconnect();
    }
  }
  function stop() {
    turn++;
    started = false;
    watcher.disconnect();
    clearInterval(urlTimer);
    document.removeEventListener("mouseup", onMouseUp, true);
    window.removeEventListener("scroll", hideSelect, { capture: true });
    closeAll();
    hideSelect();
    pill?.el.remove();
    pill = null;
    pillFor = null;
    for (const c of document.querySelectorAll("zolvy-chip")) c.remove();
    chipsFor.clear();
    chips = 0;
  }
  /** The site as the popup names it when it is switched off: the real address, never a test stand-in. */
  const SITE = location.hostname.replace(/^www\./, "");
  function apply(s) {
    if (!s || s.off?.[SITE]) return stop();
    start({ chips: s.everywhere !== false || CRYPTO.test(HOST), auto: s.auto !== false });
  }

  api("settings").then((r) => apply(r?.ok ? r.settings : { everywhere: true, auto: true, off: {} }));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync" || !(changes.off || changes.everywhere || changes.auto)) return;
    api("settings").then((r) => r?.ok && apply(r.settings));
  });
})();
