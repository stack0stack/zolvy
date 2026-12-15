// Zolvy Check, the part every screen shares: the panel on a page, the toolbar popup and the side panel.
// It asks the background worker for data (the worker is the only part that talks to Zolvy) and draws
// the token, wallet and Ask views. Nothing here holds a key, and nothing here can sign or send.
(() => {
  if (globalThis.ZolvyUI) return;

  // ---------------------------------------------------------------- addresses
  const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  /** Addresses that are programs or base coins on every page, never the token a page is about. */
  const NOT_A_TOKEN = new Set([
    "So11111111111111111111111111111111111111112", "11111111111111111111111111111111",
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
    "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL", "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
    "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8", "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s",
    "ComputeBudget111111111111111111111111111111", "SysvarRent111111111111111111111111111111111",
  ]);
  /** Whole words only, so a piece of a longer signature is never read as an address. */
  const KEY_RE = /(?<![1-9A-HJ-NP-Za-km-z])[1-9A-HJ-NP-Za-km-z]{32,44}(?![1-9A-HJ-NP-Za-km-z])/g;

  /** True when the text decodes to the 32 bytes of a Solana public key. */
  function isKey(text) {
    if (!text || text.length < 32 || text.length > 44) return false;
    const bytes = [0];
    for (const ch of text) {
      let carry = ALPHABET.indexOf(ch);
      if (carry < 0) return false;
      for (let i = 0; i < bytes.length; i++) {
        carry += bytes[i] * 58;
        bytes[i] = carry & 0xff;
        carry >>= 8;
      }
      while (carry) {
        bytes.push(carry & 0xff);
        carry >>= 8;
      }
    }
    for (const ch of text) {
      if (ch !== "1") break;
      bytes.push(0);
    }
    return bytes.length === 32;
  }
  const keysIn = (text) => [...new Set(String(text || "").match(KEY_RE) || [])].filter((k) => isKey(k) && !NOT_A_TOKEN.has(k));

  // ---------------------------------------------------------------- talking to the worker
  const GONE = "The extension was updated. Reload this tab.";
  /** One request to the background worker. Always resolves, with ok: false when something failed. */
  function api(type, data = {}) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type, ...data }, (reply) => resolve(chrome.runtime.lastError ? { ok: false, error: GONE } : reply || { ok: false, error: "No answer." }));
      } catch {
        resolve({ ok: false, error: GONE });
      }
    });
  }
  /** Opens a Zolvy page. Extension pages can open the side panel themselves; a page asks the worker. */
  const open = (path) => (ZolvyUI.openHere ? ZolvyUI.openHere(path) : api("open", { path }));

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const t = document.createElement("textarea");
      t.value = text;
      t.style.cssText = "position:fixed;opacity:0;top:0;left:0";
      document.documentElement.append(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      return ok;
    }
  }

  // ---------------------------------------------------------------- formats
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const SUB = "₀₁₂₃₄₅₆₇₈₉";
  const fin = (v) => v != null && v !== "" && Number.isFinite(Number(v));
  /** A price, with the long run of zeros in tiny prices written small: $0.0₅1873. */
  function usd(v) {
    if (!fin(v)) return "No data";
    const n = Number(v);
    const sign = n < 0 ? "-" : "";
    const a = Math.abs(n);
    if (a === 0) return "$0";
    if (a >= 1000) return `${sign}$${a.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
    if (a >= 1) return `${sign}$${a.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (a >= 0.01) return `${sign}$${a.toFixed(4)}`;
    if (a >= 0.0001) return `${sign}$${a.toFixed(6)}`;
    const m = a.toFixed(20).match(/^0\.(0+)(\d{1,4})/);
    if (!m) return `${sign}$${a.toExponential(2)}`;
    return `${sign}$0.0${[...String(m[1].length)].map((d) => SUB[d]).join("")}${m[2].replace(/0+$/, "") || "0"}`;
  }
  /** Large amounts of money: $1.30M. */
  function money(v) {
    if (!fin(v)) return "No data";
    const n = Number(v);
    const sign = n < 0 ? "-" : "";
    const a = Math.abs(n);
    if (a >= 1e9) return `${sign}$${(a / 1e9).toFixed(2)}B`;
    if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(2)}M`;
    if (a >= 1e3) return `${sign}$${(a / 1e3).toFixed(1)}K`;
    return `${sign}$${a.toFixed(2)}`;
  }
  /** How people who use each money write it. Kept in step with src/lib/pay.ts in the app. */
  const LOCALE = { EUR: "en-IE", GBP: "en-GB", CAD: "en-US", AUD: "en-US", MYR: "ms-MY", NGN: "en-NG", PHP: "en-PH", USD: "en-US", IDR: "id-ID", SGD: "en-US", INR: "en-IN", JPY: "en-US", BRL: "pt-BR", MXN: "en-US", THB: "th-TH", VND: "vi-VN", ZAR: "en-ZA", TRY: "tr-TR", KRW: "ko-KR", CHF: "de-CH" };
  const WHOLE = new Set(["IDR", "VND", "JPY", "KRW"]);
  /** A price in the reader's money: Rp 3.731, or four significant digits under one unit. */
  function fiat(v, cur = "USD") {
    if (!fin(v)) return "No data";
    if (cur === "USD") return usd(v);
    const n = Number(v);
    const opts = Math.abs(n) >= 1 ? { maximumFractionDigits: WHOLE.has(cur) ? 0 : 2 } : { maximumSignificantDigits: 4 };
    try {
      return new Intl.NumberFormat(LOCALE[cur] || "en-US", { style: "currency", currency: cur, ...opts }).format(n);
    } catch {
      return `${n} ${cur}`;
    }
  }
  const signed = (v) => (!fin(v) ? "No data" : Number(v) > 0 ? `+${money(v)}` : money(v));
  const pct = (v, d = 1) => (!fin(v) ? "No data" : `${Number(v) > 0 ? "+" : Number(v) < 0 ? "-" : ""}${Math.abs(Number(v)).toFixed(d)}%`);
  const tone = (v) => (!fin(v) ? "" : Number(v) > 0 ? "up" : Number(v) < 0 ? "down" : "");
  const count = (v) => (!fin(v) ? "No data" : Number(v).toLocaleString("en-US"));
  const amount = (v) => (!fin(v) ? "No data" : Number(v) >= 1000 ? Math.round(Number(v)).toLocaleString("en-US") : Number(v).toLocaleString("en-US", { maximumFractionDigits: 4 }));
  function age(hours) {
    if (!fin(hours)) return "No data";
    const h = Number(hours);
    if (h < 1) return `${Math.max(1, Math.round(h * 60))} minutes`;
    if (h < 48) return `${Math.round(h)} hours`;
    const d = h / 24;
    if (d < 60) return `${Math.round(d)} days`;
    const m = d / 30.4;
    if (m < 24) return `${Math.round(m)} months`;
    return `${(d / 365).toFixed(1)} years`;
  }
  const short = (a) => `${String(a).slice(0, 4)}...${String(a).slice(-4)}`;
  /** Bold, short lists and paragraphs from the AI answer, with everything else kept as text. */
  function prose(text) {
    const lines = esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").split(/\n/);
    let html = "";
    let list = false;
    for (const raw of lines) {
      const line = raw.trim();
      const item = line.match(/^(?:[-*\u2022]|\d+[.)])\s+(.*)$/);
      if (item) {
        if (!list) html += "<ul>";
        list = true;
        html += `<li>${item[1]}</li>`;
        continue;
      }
      if (list) html += "</ul>";
      list = false;
      if (line) html += `<p>${line}</p>`;
    }
    return list ? `${html}</ul>` : html;
  }

  // ---------------------------------------------------------------- look
  // A drawn tick and cross at the size of the text around them; "!" and "?" stay text. Hidden from screen readers, as the word beside them says the same.
  const mark = (d) => `<svg class="mk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline-block;width:.9em;height:.9em;vertical-align:-.1em">${d}</svg>`;
  const TICK = mark(`<path d="M5 12.5l4.5 4.5L19 7.5"/>`);
  const CROSS = mark(`<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`);
  const MARK = { clear: TICK, slow: "!", walk: CROSS };
  const LOGO = `<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#2B3FE0"/><path d="M16.5 17.5h15L16.5 30.5h15" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const svg = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
  const ICON = {
    star: svg(`<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>`),
    starOn: svg(`<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/>`),
    x: svg(`<path d="M6 6l12 12M18 6L6 18"/>`),
    back: svg(`<path d="M15 5l-7 7 7 7"/>`),
    copy: svg(`<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>`),
    out: svg(`<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>`),
    send: svg(`<path d="M12 19V5M5 12l7-7 7 7"/>`),
    bell: svg(`<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 21a1.9 1.9 0 0 0 3.4 0"/>`),
    chev: svg(`<path d="M9 6l6 6-6 6"/>`),
    min: svg(`<path d="M6 12h12"/>`, ' class="i-min"'),
    restore: svg(`<rect x="5" y="5" width="14" height="14" rx="3"/>`, ' class="i-max"'),
  };
  const KIND = {
    wallet: ["Wallet", "A Solana wallet. Here is what it holds and how its trades went."],
    program: ["Program", "This address is a program (app code) on Solana, not a token you can buy."],
    "token-account": ["Token account", "This is a token account, a box that holds one token for one wallet. It is not the token itself."],
    new: ["Unused", "Nothing has ever been stored at this address on Solana. Check that it was copied in full."],
    mint: ["No pool yet", "This is a Solana token, but CoinGecko has no pool for it yet. It may be minutes old, or not tradable at all."],
    other: ["Not a token", "This address belongs to an app on Solana (a pool or a vault, for example), and no token was found behind it."],
    unknown: ["No data", "CoinGecko has no Solana token at this address yet."],
    elsewhere: ["Not on Solana", "This ticker belongs to a coin that does not live on Solana."],
    nosymbol: ["No token", "No Solana token with this ticker has a pool with money in it."],
  };
  const VARS = `
    --card:#fff; --raised:#eef0f8; --raised2:#e1e4f2; --line:#dfe2ee; --text:#14162b; --muted:#565b78; --brand:#2b3fe0; --brand-text:#2b3fe0;
    --up:#0b7a4b; --down:#c4283a; --caution:#8a5a00;`;
  const DARK = `
    --card:#191b30; --raised:#23263f; --raised2:#2d3152; --line:#2c2f4a; --text:#f1f2fa; --muted:#a6abc6; --brand:#4f62ff; --brand-text:#a3adff;
    --up:#3dcb8a; --down:#f0616d; --caution:#f2c14b;`;
  /** Just enough for the small button next to an address, shared by every one on the page. */
  const CHIP_CSS = `
    :host { all: initial; display: inline; }
    .zv { ${VARS} } @media (prefers-color-scheme: dark) { .zv { ${DARK} } }
    .chip { display:inline-flex; align-items:center; gap:4px; height:20px; margin:0 0 0 4px; padding:0 6px 0 2px; border-radius:6px; border:1px solid var(--line); background:var(--card); color:var(--text); font-family:Figtree,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif; font-size:11.5px; font-weight:700; line-height:1; letter-spacing:0; vertical-align:middle; white-space:nowrap; cursor:pointer; box-shadow:0 1px 2px rgba(0,0,0,.18); }
    .chip:hover { border-color:var(--brand); }
    .chip:focus-visible { outline:2px solid var(--brand-text); outline-offset:1px; }
    .logo { display:block; width:16px; height:16px; flex:none; }
    .n { margin-left:4px; color:var(--muted); }
    .clear { color:var(--up); } .slow { color:var(--caution); } .walk { color:var(--down); } .none { color:var(--muted); } .brand { color:var(--brand-text); }
    .wait { display:inline-block; width:30px; height:8px; border-radius:6px; background:linear-gradient(90deg,var(--raised) 25%,var(--raised2) 37%,var(--raised) 63%); background-size:400% 100%; animation:zsh 1.4s ease infinite; }
    @keyframes zsh { 0% { background-position:100% 50%; } 100% { background-position:0 50%; } }
    @media (prefers-reduced-motion: reduce) { .wait { animation:none; } }`;
  const CSS = `
    :host { all: initial; }
    .zv { ${VARS} color:var(--text); font-family:Figtree,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif; font-size:14px; line-height:1.45; text-align:left; letter-spacing:0; }
    @media (prefers-color-scheme: dark) { .zv { ${DARK} } }
    .zv *, .zv *::before, .zv *::after { box-sizing:border-box; }
    .zv button { font-family:inherit; }
    .zv p { margin:0; }
    .zv a { color:var(--brand-text); }
    .clear, .up { color:var(--up); } .slow { color:var(--caution); } .walk, .down { color:var(--down); } .none, .muted { color:var(--muted); } .brand { color:var(--brand-text); }
    .logo { display:block; width:22px; height:22px; flex:none; }
    .small { font-size:12px; }
    .err { color:var(--caution); }
    .mono { font-family:ui-monospace,Consolas,monospace; font-size:12px; word-break:break-all; }

    .panel { position:fixed; z-index:2147483647; display:flex; flex-direction:column; width:min(392px, calc(100vw - 16px)); max-height:min(660px, calc(100vh - 16px)); border-radius:16px; border:1px solid var(--line); background:var(--card); box-shadow:0 18px 50px rgba(0,0,0,.38); overflow:hidden; }
    .view { display:flex; flex-direction:column; min-height:0; flex:1; }
    .hd, .tabs, .ft { flex:none; }
    .panel .hd { position:relative; padding-top:16px; cursor:grab; user-select:none; touch-action:none; }
    .panel .hd::before { content:""; position:absolute; top:6px; left:50%; width:36px; height:4px; margin-left:-18px; border-radius:4px; background:var(--raised2); }
    .panel.dragging { box-shadow:0 24px 60px rgba(0,0,0,.45); }
    .panel.dragging .hd { cursor:grabbing; }
    .ib .i-max, .mini-v { display:none; }
    .panel.min { width:max-content; min-width:260px; max-width:min(392px, calc(100vw - 16px)); max-height:none !important; }
    .panel.min .tabs, .panel.min .bd, .panel.min .ft { display:none; }
    .panel.min .ib .i-min { display:none; }
    .panel.min .ib .i-max { display:block; }
    .panel.min .mini-v { display:inline; flex:none; font-size:13px; font-weight:800; white-space:nowrap; }
    .panel.min .px, .panel.min .nm { display:none; }
    .hd { display:flex; align-items:center; gap:10px; padding:12px 12px 10px 14px; }
    .hd .av { width:40px; height:40px; border-radius:999px; object-fit:cover; background:var(--raised); flex:none; }
    .hd .logo { width:36px; height:36px; }
    .who { flex:1; min-width:0; }
    .sym { display:flex; align-items:baseline; gap:6px; font-weight:800; font-size:16px; white-space:nowrap; overflow:hidden; }
    .sym .nm { overflow:hidden; text-overflow:ellipsis; font-weight:500; font-size:13px; color:var(--muted); }
    .px { font-size:13px; font-weight:600; font-variant-numeric:tabular-nums; }
    .ib { display:grid; place-items:center; width:36px; height:36px; padding:0; border-radius:10px; border:0; background:var(--raised); color:var(--text); cursor:pointer; flex:none; }
    .ib:hover { background:var(--raised2); }
    .ib[aria-pressed="true"] { color:#e9a800; }
    .ib svg { width:18px; height:18px; }
    .tabs { display:flex; padding:0 8px; border-bottom:1px solid var(--line); overflow-x:auto; scrollbar-width:none; }
    .tab { flex:1 0 auto; min-height:40px; padding:0 10px; border:0; border-bottom:2px solid transparent; background:none; color:var(--muted); font-size:13px; font-weight:700; cursor:pointer; }
    .tab:hover { color:var(--text); }
    .tab[aria-selected="true"] { color:var(--text); border-bottom-color:var(--brand); }
    .bd { flex:1; min-height:0; overflow:auto; padding:12px 14px 16px; overscroll-behavior:contain; }
    .ft { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 14px; border-top:1px solid var(--line); font-size:11px; color:var(--muted); }
    .ft a { font-weight:700; text-decoration:none; }
    .zv :focus-visible { outline:2px solid var(--brand-text); outline-offset:2px; }

    .verdict { font-size:21px; font-weight:800; line-height:1.2; }
    .sum { margin-top:4px; }
    .meter { position:relative; display:flex; gap:3px; height:8px; margin-top:12px; }
    .meter i { display:block; height:100%; border-radius:4px; opacity:.28; }
    .meter i.on { opacity:1; }
    .dot { position:absolute; top:50%; width:14px; height:14px; margin:-7px 0 0 -7px; border-radius:999px; background:var(--text); border:2px solid var(--card); }
    .score { margin-top:6px; font-size:12px; color:var(--muted); }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin:12px 0 0; }
    .grid > div { min-width:0; padding:7px 9px; border-radius:10px; background:var(--raised); }
    .grid dt { font-size:11px; color:var(--muted); }
    .grid dd { margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:700; font-variant-numeric:tabular-nums; }
    .sec { margin:18px 0 6px; font-size:13px; font-weight:800; }
    .grp { margin:12px 0 2px; font-size:12px; font-weight:700; color:var(--muted); }
    .checks { list-style:none; margin:0; padding:0; }
    .ck { display:flex; gap:9px; width:100%; margin:0; padding:7px 6px; border:0; border-radius:10px; background:none; color:inherit; font-size:13px; text-align:left; cursor:pointer; }
    .ck:hover { background:var(--raised); }
    .ck .tx { flex:1; min-width:0; }
    .ck .ti { display:block; font-weight:700; }
    .st { flex:none; display:grid; place-items:center; width:18px; height:18px; margin-top:1px; border-radius:999px; color:var(--card); font-size:11px; font-weight:800; }
    .st.ok { background:var(--up); } .st.warn { background:var(--caution); } .st.bad { background:var(--down); } .st.nodata { background:var(--raised2); color:var(--muted); }
    .more { margin:0 6px 8px 33px; padding:8px 10px; border-radius:10px; background:var(--raised); font-size:12.5px; }
    .more p + p { margin-top:6px; }
    .more b { font-weight:700; }

    .btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-height:42px; padding:0 16px; border-radius:999px; border:0; font-size:14px; font-weight:700; text-decoration:none; white-space:nowrap; cursor:pointer; }
    .btn svg { width:16px; height:16px; }
    .btn.main { background:var(--brand); color:#fff; }
    .btn.alt { background:var(--raised); color:var(--text); }
    .btn:disabled { opacity:.55; cursor:default; }
    .acts { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
    .acts .btn { flex:1 1 140px; min-width:0; overflow:hidden; text-overflow:ellipsis; }
    .pills { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
    .pp { min-height:32px; padding:0 12px; border-radius:999px; border:1px solid var(--line); background:var(--card); color:var(--text); font-size:13px; font-weight:700; cursor:pointer; }
    .pp:hover { border-color:var(--brand); }
    .pp[aria-pressed="true"] { background:var(--brand); border-color:var(--brand); color:#fff; }
    .in { width:100%; min-width:0; min-height:42px; padding:0 12px; border-radius:12px; border:1px solid var(--line); background:var(--raised); color:var(--text); font-family:inherit; font-size:14px; }
    .in::placeholder { color:var(--muted); }
    .in:focus { outline:2px solid var(--brand-text); outline-offset:0; }
    .row { display:flex; align-items:center; gap:6px; }
    .lab { display:block; margin:12px 0 4px; font-size:12px; font-weight:700; color:var(--muted); }
    .note { margin-top:10px; font-size:12px; color:var(--muted); }
    .box { margin-top:12px; padding:12px; border-radius:12px; background:var(--raised); }
    .big { font-size:18px; font-weight:800; font-variant-numeric:tabular-nums; }

    .sk, .wait { display:block; height:14px; margin:8px 0; border-radius:8px; background:linear-gradient(90deg,var(--raised) 25%,var(--raised2) 37%,var(--raised) 63%); background-size:400% 100%; animation:zsh 1.4s ease infinite; }
    .wait { display:inline-block; width:64px; height:10px; margin:0; }
    @keyframes zsh { 0% { background-position:100% 50%; } 100% { background-position:0 50%; } }
    .spin { display:inline-block; flex:none; width:13px; height:13px; border-radius:50%; border:2px solid rgba(128,130,150,.35); border-top-color:currentColor; animation:zspin .8s linear infinite; }
    @keyframes zspin { to { transform:rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .sk, .wait, .spin { animation:none; } }

    .list { list-style:none; margin:0; padding:0; }
    .lr { display:flex; align-items:center; gap:10px; width:100%; padding:8px 6px; border:0; border-radius:10px; background:none; color:inherit; font-size:13px; text-align:left; text-decoration:none; cursor:pointer; }
    .lr:hover { background:var(--raised); }
    .lr .av { width:30px; height:30px; border-radius:999px; object-fit:cover; background:var(--raised); flex:none; }
    .lr .grow { flex:1; min-width:0; }
    .lr .grow > b, .lr .grow > span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .lr .r { flex:none; text-align:right; font-variant-numeric:tabular-nums; }
    .lr .sub { font-size:12px; color:var(--muted); }
    .lr > svg { width:16px; height:16px; flex:none; color:var(--muted); }

    .tfs { display:flex; gap:4px; }
    .tfs .pp { flex:1; min-height:30px; padding:0; }
    .chart { position:relative; height:170px; margin-top:10px; border-radius:12px; background:var(--raised); overflow:hidden; touch-action:none; }
    .chart svg { display:block; width:100%; height:100%; }
    .chart .msg { position:absolute; inset:0; display:grid; place-items:center; padding:12px; text-align:center; font-size:13px; color:var(--muted); }
    .readout { display:flex; justify-content:space-between; gap:8px; margin-top:6px; font-size:12px; color:var(--muted); font-variant-numeric:tabular-nums; }
    .span { margin:4px 0 0; font-size:12px; line-height:1.4; }

    .seg2 { display:grid; grid-template-columns:1fr 1fr; gap:4px; padding:4px; border-radius:999px; background:var(--raised); }
    .seg2 button { min-height:40px; border:0; border-radius:999px; background:none; color:var(--muted); font-size:14px; font-weight:800; cursor:pointer; }
    .seg2 .buy[aria-pressed="true"] { background:var(--up); color:var(--card); }
    .seg2 .sell[aria-pressed="true"] { background:var(--down); color:var(--card); }
    .seg3 { display:inline-grid; grid-template-columns:1fr 1fr; gap:2px; padding:2px; border-radius:999px; background:var(--raised); }
    .seg3 button { min-height:30px; padding:0 12px; border:0; border-radius:999px; background:none; color:var(--muted); font-size:12px; font-weight:800; cursor:pointer; }
    .seg3 button[aria-pressed="true"] { background:var(--card); color:var(--text); box-shadow:0 1px 2px rgba(0,0,0,.2); }
    .amt { display:flex; align-items:center; gap:6px; margin-top:6px; padding:0 14px; border-radius:12px; border:1px solid var(--line); background:var(--raised); }
    .amt:focus-within { outline:2px solid var(--brand-text); }
    .amt input { flex:1; min-width:0; min-height:50px; padding:0; border:0; background:none; color:var(--text); font-family:inherit; font-size:22px; font-weight:800; outline:none; }
    .amt input::placeholder { color:var(--muted); }
    .amt span { font-weight:800; color:var(--muted); }
    .bal { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:12px; font-size:13px; }
    .btn.buy { background:var(--up); color:var(--card); }
    .btn.sell { background:var(--down); color:var(--card); }
    .linkb { padding:0; border:0; background:none; color:var(--brand-text); font-size:inherit; font-weight:700; cursor:pointer; }
    .chat { display:flex; flex-direction:column; gap:10px; }
    .q { align-self:flex-end; max-width:88%; padding:8px 12px; border-radius:14px 14px 4px 14px; background:var(--brand); color:#fff; overflow-wrap:anywhere; }
    .a { padding:10px 12px; border-radius:14px; background:var(--raised); overflow-wrap:anywhere; }
    .a ul { margin:6px 0 0; padding-left:18px; }
    .a li { margin:3px 0; }
    .a p + p, .a ul + p, .a p + ul { margin-top:6px; }
    .a .steps, .a .cards { padding-left:0; }
    .steps { list-style:none; margin:0 0 6px; padding:0; font-size:12px; color:var(--muted); }
    .steps li { display:flex; align-items:center; gap:6px; margin-top:3px; }
    .cards { margin-top:8px; }
    .askf { display:flex; gap:6px; margin-top:10px; }
    .send { display:grid; place-items:center; width:42px; height:42px; flex:none; padding:0; border:0; border-radius:999px; background:var(--brand); color:#fff; cursor:pointer; }
    .send svg { width:18px; height:18px; }
    .send:disabled { opacity:.5; cursor:default; }

    .sw { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:40px; font-size:13px; }
    .switch { position:relative; flex:none; width:44px; height:26px; padding:0; border:0; border-radius:999px; background:var(--raised2); cursor:pointer; }
    .switch[aria-checked="true"] { background:var(--brand); }
    .switch i { position:absolute; top:3px; left:3px; width:20px; height:20px; border-radius:999px; background:#fff; transition:transform 150ms; }
    .switch[aria-checked="true"] i { transform:translateX(18px); }

    .pill { position:fixed; right:16px; bottom:16px; z-index:2147482000; display:flex; align-items:center; gap:6px; min-height:48px; padding:0 6px 0 8px; border-radius:14px; border:1px solid var(--line); background:var(--card); box-shadow:0 8px 28px rgba(0,0,0,.3); font-size:14px; font-weight:700; }
    .pill .go { display:flex; align-items:center; gap:8px; min-height:44px; padding:0 4px; border:0; background:none; color:inherit; font-size:14px; font-weight:700; cursor:pointer; }
    .pill .go .logo { width:26px; height:26px; }
    .pill .x { display:grid; place-items:center; width:30px; height:30px; padding:0; border:0; border-radius:8px; background:var(--raised); color:var(--muted); cursor:pointer; }
    .pill .x svg { width:15px; height:15px; }
    .selbtn { position:fixed; z-index:2147483647; display:flex; align-items:center; gap:6px; height:32px; padding:0 10px 0 5px; border-radius:9px; border:1px solid var(--line); background:var(--card); color:var(--text); font-size:13px; font-weight:700; box-shadow:0 6px 20px rgba(0,0,0,.3); cursor:pointer; }`;

  /** The label inside the small button next to an address. */
  function chipLabel(item, idle) {
    if (idle) return `<span class="brand">Check</span>`;
    if (!item) return `<span class="wait" aria-label="Checking"></span>`;
    if (item.error) return `<span class="none">Offline</span>`;
    if (item.found) {
      const v = item.verdict;
      return `<span class="${v.level}">${MARK[v.level]} ${esc(v.label)}</span><span class="n">${v.score}</span>`;
    }
    return `<span class="none">${esc((KIND[item.kind] || KIND.unknown)[0])}</span>`;
  }
  /** The longer label in the pill at the bottom of a token page. */
  function pillLabel(item) {
    if (!item) return `<span class="wait" aria-label="Checking"></span><span class="none" style="font-weight:600">Checking</span>`;
    if (item.error) return `<span class="none">Offline, tap to retry</span>`;
    if (item.found) return `<span class="${item.verdict.level}">${MARK[item.verdict.level]} ${esc(item.verdict.label)}</span><span class="none">, risk ${item.verdict.score}</span>`;
    return `<span class="none">${esc((KIND[item.kind] || KIND.unknown)[0])}</span>`;
  }

  // ---------------------------------------------------------------- Ask, used in the token view and on its own
  const NOTE_AI = "Written by an AI model from Zolvy's checks and CoinGecko data. It can be wrong and it is not advice.";

  /**
   * A conversation with Ask Zolvy. The answer streams in from the worker one event at a time:
   * each step it takes, cards for tokens it looked at, then the answer.
   */
  function chat(el, { context = null, wallet = null, suggestions = [], placeholder = "Ask about a token, a wallet or the market", onToken = null }) {
    const turns = [];
    const shown = [];
    let busy = false;
    el.innerHTML = `<div class="chat" aria-live="polite"></div><div class="pills sg"></div>
      <form class="askf"><input class="in" maxlength="500" autocomplete="off" placeholder="${esc(placeholder)}" aria-label="Your question"><button class="send" type="submit" aria-label="Ask">${ICON.send}</button></form>
      <p class="note">${NOTE_AI}</p>`;
    const list = el.querySelector(".chat");
    const sg = el.querySelector(".sg");
    const form = el.querySelector("form");
    const input = form.querySelector("input");

    function card(c) {
      if (c.kind === "token") return `<li><button class="lr" type="button" data-token="${esc(c.address)}">${c.image ? `<img class="av" src="${esc(c.image)}" alt="">` : `<span class="av"></span>`}<span class="grow"><b>${esc(c.symbol)}</b><span class="sub">${usd(c.price)} <span class="${tone(c.change24h)}">${pct(c.change24h)}</span></span></span><span class="r ${c.verdict.level}">${MARK[c.verdict.level]} ${esc(c.verdict.label)}<span class="sub" style="display:block">Risk ${c.verdict.score}</span></span></button></li>`;
      if (c.kind === "quote") return `<li><button class="lr" type="button" data-open="/t/${esc(c.address)}?usd=${esc(c.usd)}#swap"><span class="grow"><b>${amount(c.tokens)} ${esc(c.symbol)} for $${esc(c.usd)}</b><span class="sub">Quote from Jupiter, not a trade</span></span>${ICON.out}</button></li>`;
      if (c.kind === "wallet") return `<li><button class="lr" type="button" data-open="/w/${esc(c.address)}"><span class="grow"><b>Wallet ${esc(short(c.address))}</b><span class="sub">Worth ${money(c.valueUsd)}, this week ${signed(c.weekUsd)}</span></span>${ICON.out}</button></li>`;
      return "";
    }
    function draw() {
      list.innerHTML = shown
        .map((e) => `<div class="q">${esc(e.q)}</div><div class="a">
          ${e.steps.length ? `<ul class="steps">${e.steps.map((s) => `<li>${s.done ? `<span class="${s.ok ? "up" : "err"}">${s.ok ? TICK : "!"}</span>` : `<span class="spin" aria-hidden="true"></span>`}${esc(s.text)}</li>`).join("")}</ul>` : ""}
          ${e.answer ? prose(e.answer) : e.error ? `<p class="err">${esc(e.error)}</p>` : `<p class="muted" style="display:flex;align-items:center;gap:6px"><span class="spin" aria-hidden="true"></span>${e.steps.length && e.steps.every((x) => x.done) ? "Writing the answer" : "Thinking"}</p>`}
          ${e.cards?.length ? `<ul class="list cards">${e.cards.map(card).join("")}</ul>` : ""}
        </div>`)
        .join("");
      sg.innerHTML = shown.length ? "" : suggestions.map((s) => `<button class="pp" type="button" data-ask="${esc(s)}">${esc(s)}</button>`).join("");
      form.querySelector(".send").disabled = busy;
      el.closest(".bd")?.scrollTo({ top: 1e6 });
    }
    function ask(text) {
      const q = text.trim();
      if (!q || busy) return;
      busy = true;
      const content = context && turns.length === 0 ? `${q}\n\n(Token: ${context.symbol}, address ${context.address})` : q;
      turns.push({ role: "user", content });
      const entry = { q, steps: [], answer: null, error: null, cards: [] };
      shown.push(entry);
      draw();
      let port;
      try {
        port = chrome.runtime.connect({ name: "ask" });
      } catch {
        entry.error = GONE;
        busy = false;
        return draw();
      }
      let ended = false;
      port.onMessage.addListener((ev) => {
        if (ev.type === "step") entry.steps.push({ id: ev.id, text: ev.text, done: false });
        else if (ev.type === "step-done") Object.assign(entry.steps.find((s) => s.id === ev.id) || {}, { done: true, ok: ev.ok });
        else if (ev.type === "cards") entry.cards.push(...(ev.cards || []));
        else if (ev.type === "answer") {
          entry.answer = ev.text;
          turns.push({ role: "assistant", content: ev.text });
        } else if (ev.type === "error") entry.error = ev.text;
        else if (ev.type === "end") {
          ended = true;
          busy = false;
          if (!entry.answer && !entry.error) entry.error = "The answer did not come through. Try again.";
          port.disconnect();
        }
        draw();
      });
      port.onDisconnect.addListener(() => {
        if (ended) return;
        busy = false;
        if (!entry.answer && !entry.error) entry.error = "The answer did not come through. Try again.";
        draw();
      });
      port.postMessage({ turns: turns.slice(-8), wallet });
    }
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = input.value;
      input.value = "";
      ask(text);
    });
    el.addEventListener("click", (e) => {
      const t = e.target.closest("[data-ask],[data-token],[data-open]");
      if (!t || !el.contains(t)) return;
      if (t.dataset.ask) ask(t.dataset.ask);
      else if (t.dataset.token) {
        if (onToken) onToken(t.dataset.token);
        else open(`/t/${t.dataset.token}`);
      }
      else if (t.dataset.open) open(t.dataset.open);
    });
    draw();
    return { ask, focus: () => input.focus() };
  }

  // ---------------------------------------------------------------- the chart
  function drawChart(box, candles, readout) {
    const pts = candles.filter((c) => fin(c.close));
    if (pts.length < 2) {
      box.innerHTML = `<div class="msg">Not enough trades in this range to draw a line.</div>`;
      return;
    }
    const W = 360;
    const H = 170;
    const pad = 10;
    const lo = Math.min(...pts.map((c) => c.low ?? c.close));
    const hi = Math.max(...pts.map((c) => c.high ?? c.close));
    const span = hi - lo || hi || 1;
    const x = (i) => (i / (pts.length - 1)) * W;
    const y = (v) => pad + (1 - (v - lo) / span) * (H - pad * 2);
    const up = pts[pts.length - 1].close >= pts[0].close;
    const color = up ? "var(--up)" : "var(--down)";
    const line = pts.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(c.close).toFixed(1)}`).join(" ");
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Price line, ${up ? "up" : "down"} over this range">
      <defs><linearGradient id="zg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      <path d="${line} L${W} ${H} L0 ${H} Z" fill="url(#zg)"/>
      <path d="${line}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/>
      <line class="cx" x1="0" x2="0" y1="0" y2="${H}" stroke="var(--muted)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" visibility="hidden"/>
      <circle class="cd" r="4" fill="${color}" stroke="var(--card)" stroke-width="2" visibility="hidden"/>
    </svg>`;
    const s = box.querySelector("svg");
    const cx = s.querySelector(".cx");
    const cd = s.querySelector(".cd");
    // A record that spans months is read by date, a short one by time of day.
    const long = pts[pts.length - 1].time - pts[0].time > 20 * 86400;
    const when = (t) => new Date(t * 1000).toLocaleString("en-US", long ? { month: "short", day: "numeric", year: "numeric" } : { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    const rest = () => {
      const last = pts[pts.length - 1];
      readout.innerHTML = `<span>${usd(last.close)}</span><span>${when(last.time)}</span>`;
    };
    rest();
    s.addEventListener("pointermove", (e) => {
      const r = s.getBoundingClientRect();
      const i = Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1))));
      const px = x(i);
      cx.setAttribute("x1", px);
      cx.setAttribute("x2", px);
      cd.setAttribute("cx", px);
      cd.setAttribute("cy", y(pts[i].close));
      cx.setAttribute("visibility", "visible");
      cd.setAttribute("visibility", "visible");
      readout.innerHTML = `<span>${usd(pts[i].close)}</span><span>${when(pts[i].time)}</span>`;
    });
    s.addEventListener("pointerleave", () => {
      cx.setAttribute("visibility", "hidden");
      cd.setAttribute("visibility", "hidden");
      rest();
    });
  }

  // ---------------------------------------------------------------- the view for one address
  const GROUPS = [["exit", "Can you get out?"], ["control", "Who controls it?"], ["crowd", "Is anyone there?"], ["price", "What is the price doing?"], ["project", "Who is behind it?"]];
  const BANDS = [["var(--up)", 12, "Low"], ["var(--caution)", 23, "Moderate"], ["var(--down)", 30, "High"], ["var(--down)", 35, "Severe"]];
  const STATUS = { ok: TICK, warn: "!", bad: CROSS, nodata: "?" };
  // "all" is the token's whole price record, from its first candle to now. The rest are candle sizes.
  const TFS = ["all", "5m", "15m", "1h", "4h", "1d"];
  const TF_NAME = { all: "All" };
  const SIZE_NAME = { "1m": "1 minute", "5m": "5 minute", "15m": "15 minute", "1h": "1 hour", "4h": "4 hour", "12h": "12 hour", "1d": "1 day", "4d": "4 day" };
  const FOOT = `<a href="https://www.coingecko.com/en/api/?utm_source=zolvy&utm_medium=referral" target="_blank" rel="noopener">Powered by CoinGecko API</a><span>Not advice</span>`;

  /**
   * Draws everything Zolvy knows about one address into el: a token (check, chart, buy, ask, alerts
   * and links into Zolvy), a wallet, or what else the address is. close and back add those buttons.
   */
  function mount(el, { address, item = null, close = null, back = null, minimize = null, onItem = null, tab = "check", note = null }) {
    const s = { address, item, full: null, wallet: null, money: null, tab, tf: "all", candles: new Map(), watch: null, open: new Set(), trade: { side: "buy", unit: "SOL", amount: "0.1", pct: null, wallet: undefined, bal: null, quote: null, quoting: false } };
    let talk = null;
    let alive = true;
    let quoteTimer = null;
    el.classList.add("view");

    const head = (inner) => `<header class="hd">${back ? `<button class="ib" type="button" data-act="back" aria-label="Back">${ICON.back}</button>` : ""}${inner}${minimize ? `<button class="ib" type="button" data-act="min" aria-label="Minimize or bring back">${ICON.min}${ICON.restore}</button>` : ""}${close ? `<button class="ib" type="button" data-act="close" aria-label="Close">${ICON.x}</button>` : ""}</header>`;
    const plainHead = (title, sub) => head(`${LOGO}<div class="who"><div class="sym">${esc(title)}</div><div class="px muted mono" style="font-size:12px">${esc(sub)}</div></div><button class="ib" type="button" data-act="copy" aria-label="Copy the address">${ICON.copy}</button>`);

    /** The reader's money, when it is not dollars and its rate is known. */
    const cur = () => (s.money?.cur && s.money.cur !== "USD" && fin(s.money.per) ? s.money.cur : "USD");
    const per = () => (cur() === "USD" ? 1 : Number(s.money.per));
    const local = (price) => (cur() !== "USD" && fin(price) ? fiat(Number(price) * per(), cur()) : "");

    function render() {
      if (!alive) return;
      const it = s.item;
      if (!it) {
        el.innerHTML = `${plainHead("Zolvy check", short(address))}<div class="bd"><span class="sk" style="width:40%;height:22px"></span><span class="sk"></span><span class="sk" style="width:80%"></span><span class="sk" style="height:60px"></span></div><div class="ft">${FOOT}</div>`;
        return;
      }
      if (it.error) {
        el.innerHTML = `${plainHead("Zolvy check", short(address))}<div class="bd"><p class="err" style="font-weight:700">Zolvy did not answer.</p><p class="note" style="margin-top:4px">${esc(it.error)}</p>
          <div class="acts"><button class="btn main" type="button" data-act="retry">Try again</button></div>
          <p class="note">Check that you are online and try again in a moment.</p></div><div class="ft">${FOOT}</div>`;
        return;
      }
      if (!it.found && it.kind === "wallet") return renderWallet();
      if (!it.found && (it.kind === "elsewhere" || it.kind === "nosymbol")) {
        const sym = esc(it.symbol);
        const text = it.kind === "elsewhere"
          ? `$${sym} is ${esc(it.name || "a coin")}, which does not live on Solana. Zolvy checks Solana tokens.`
          : `No Solana token with the ticker $${sym} has a pool with money in it. It may be a stock, a coin on another chain, or too new for CoinGecko.`;
        const go = it.coinId
          ? `<button class="btn main" type="button" data-open="/c/${esc(it.coinId)}">See this coin in Zolvy ${ICON.out}</button>`
          : `<button class="btn main" type="button" data-open="/ask?q=${esc(encodeURIComponent(`What is $${it.symbol}?`))}">Ask Zolvy about $${sym} ${ICON.out}</button>`;
        el.innerHTML = `${head(`${LOGO}<div class="who"><div class="sym">$${sym}</div><div class="px muted">${esc(KIND[it.kind][0])}</div></div>`)}<div class="bd"><p>${text}</p><div class="acts">${go}</div></div><div class="ft">${FOOT}</div>`;
        return;
      }
      if (!it.found) {
        const [title, text] = KIND[it.kind] || KIND.unknown;
        el.innerHTML = `${plainHead(title, short(address))}<div class="bd"><p>${esc(text)}</p><p class="mono note">${esc(address)}</p>
          <div class="acts"><button class="btn main" type="button" data-open="/t/${esc(address)}">Open in Zolvy ${ICON.out}</button></div></div><div class="ft">${FOOT}</div>`;
        return;
      }
      const t = s.full?.token;
      const change = t?.pool?.change?.h24 ?? it.change24h;
      el.innerHTML = `${head(`${it.image ? `<img class="av" src="${esc(it.image)}" alt="">` : `<span class="av"></span>`}
          <div class="who"><div class="sym">${esc(it.symbol)}<span class="nm">${esc(it.name)}</span></div><div class="px">${usd(t?.price ?? it.price)} <span class="${tone(change)}">${pct(change)}</span> <span class="muted" style="font-weight:500">24h</span></div>${local(t?.price ?? it.price) ? `<div class="muted" style="font-size:12px">About ${esc(local(t?.price ?? it.price))}</div>` : ""}</div>
          <span class="mini-v ${(s.full?.verdict ?? it.verdict).level}">${MARK[(s.full?.verdict ?? it.verdict).level]} ${esc((s.full?.verdict ?? it.verdict).label)} <span class="muted">${(s.full?.verdict ?? it.verdict).score}</span></span>
          <button class="ib" type="button" data-act="watch" aria-pressed="${Boolean(s.watch)}" aria-label="${s.watch ? "Stop watching" : "Watch"} ${esc(it.symbol)}">${s.watch ? ICON.starOn : ICON.star}</button>`)}
        <div class="tabs" role="tablist">${[["check", "Check"], ["chart", "Chart"], ["trade", "Trade"], ["ask", "Ask"], ["more", "Alerts and more"]].map(([id, name]) => `<button class="tab" type="button" role="tab" data-tab="${id}" aria-selected="${s.tab === id}">${name}</button>`).join("")}</div>
        <div class="bd" role="tabpanel"></div>
        <div class="ft">${FOOT}</div>`;
      body();
    }

    function body() {
      const bd = el.querySelector(".bd");
      if (!bd) return;
      for (const b of el.querySelectorAll(".tab")) b.setAttribute("aria-selected", String(b.dataset.tab === s.tab));
      if (s.tab === "check") bd.innerHTML = checkTab();
      else if (s.tab === "chart") chartTab(bd);
      else if (s.tab === "trade") tradeTab(bd);
      else if (s.tab === "ask") askTab(bd);
      else bd.innerHTML = moreTab();
      if (s.tab !== "ask") bd.scrollTop = 0;
    }

    function checkTab() {
      const it = s.item;
      const v = s.full?.verdict ?? it.verdict;
      const t = s.full?.token;
      const cells = [
        ["Selling again", esc(it.exit || "No data")],
        ["Money in pools", money(it.liquidity)],
        ["Holders", count(t?.info?.holderCount ?? it.holders)],
        ["Market cap", money(t?.marketCap ?? t?.fdv ?? it.marketCap)],
        ["Pool age", age(t?.pool?.ageHours ?? it.poolAgeHours)],
        ["Traded in 24h", money(t?.volume24h)],
      ];
      let list;
      if (s.full?.checks?.length) {
        const checks = s.full.checks;
        const order = { bad: 0, warn: 1, ok: 2, nodata: 3 };
        list = GROUPS.map(([g, name]) => {
          const rows = checks.filter((c) => c.group === g).sort((a, b) => order[a.status] - order[b.status]);
          if (!rows.length) return "";
          return `<h4 class="grp">${esc(name)}</h4><ul class="checks">${rows
            .map((c) => `<li><button class="ck" type="button" data-ck="${esc(c.id)}" aria-expanded="${s.open.has(c.id)}"><span class="st ${c.status}" aria-label="${c.status === "ok" ? "Fine" : c.status === "warn" ? "Look twice" : c.status === "bad" ? "Problem" : "No data"}">${STATUS[c.status]}</span><span class="tx"><span class="ti">${esc(c.title)}</span>${esc(c.text)}</span></button>${s.open.has(c.id) ? `<div class="more"><p><b>Why it matters.</b> ${esc(c.why)}</p><p><b>How it is judged.</b> ${esc(c.rule)}</p><p><b>What you can do.</b> ${esc(c.tip)}</p></div>` : ""}</li>`)
            .join("")}</ul>`;
        }).join("");
      } else {
        const top = (it.flagged || []).slice(0, 4);
        list = `${top.length ? `<ul class="checks">${top.map((c) => `<li><div class="ck"><span class="st ${c.status}">${STATUS[c.status]}</span><span class="tx"><span class="ti">${esc(c.title)}</span>${esc(c.text)}</span></div></li>`).join("")}</ul>` : ""}<span class="sk"></span><span class="sk" style="width:70%"></span>`;
      }
      return `${note ? `<p class="box small" style="margin:0 0 12px">${esc(note)}</p>` : ""}<div class="verdict ${v.level}">${MARK[v.level]} ${esc(v.label)}</div>
        <p class="sum">${esc(v.summary)}</p>
        <div class="meter" aria-hidden="true">${BANDS.map(([c, w, n]) => `<i class="${n === v.band ? "on" : ""}" style="flex:${w};background:${c}"></i>`).join("")}<span class="dot" style="left:${Math.min(98, Math.max(2, v.score))}%"></span></div>
        <div class="score">Risk ${v.score} of 100, ${esc(String(v.band).toLowerCase())}${v.total ? `; ${v.counted} of ${v.total} checks had data` : ""}</div>
        <dl class="grid">${cells.map(([k, val]) => `<div><dt>${k}</dt><dd>${val}</dd></div>`).join("")}</dl>
        <h3 class="sec">What was checked${s.full?.checks ? ` <span class="muted" style="font-weight:600">(tap one for why it matters)</span>` : ""}</h3>
        ${list}
        <div class="acts"><button class="btn main" type="button" data-open="/t/${esc(it.address)}">Open the full check ${ICON.out}</button><button class="btn alt" type="button" data-tab="trade">Trade</button></div>`;
    }

    async function chartTab(bd) {
      const pool = s.full?.token?.pool?.address;
      bd.innerHTML = `<div class="tfs" role="group" aria-label="Range">${TFS.map((tf) => `<button class="pp" type="button" data-tf="${tf}" aria-pressed="${s.tf === tf}">${TF_NAME[tf] || tf}</button>`).join("")}</div>
        <div class="chart">${s.full ? "" : `<div class="msg">Loading</div>`}</div><div class="readout"></div><p class="muted span"></p><dl class="grid stats"></dl>
        <div class="acts"><button class="btn alt" type="button" data-open="/t/${esc(s.item.address)}#chart">Candles and live trades ${ICON.out}</button></div>`;
      const box = bd.querySelector(".chart");
      const t = s.full?.token;
      if (!s.full) return;
      if (!pool) {
        box.innerHTML = `<div class="msg">This token has no pool yet, so there is no price to chart.</div>`;
        return;
      }
      const p = t.pool;
      bd.querySelector(".stats").innerHTML = [
        ["5 minutes", `<span class="${tone(p.change.m5)}">${pct(p.change.m5)}</span>`],
        ["1 hour", `<span class="${tone(p.change.h1)}">${pct(p.change.h1)}</span>`],
        ["6 hours", `<span class="${tone(p.change.h6)}">${pct(p.change.h6)}</span>`],
        ["24 hours", `<span class="${tone(p.change.h24)}">${pct(p.change.h24)}</span>`],
        ["Buys in 24h", count(p.h24?.buys)],
        ["Sells in 24h", count(p.h24?.sells)],
      ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
      const tf = s.tf;
      if (!s.candles.has(tf)) {
        box.innerHTML = `<div class="msg"><span class="spin" aria-hidden="true"></span></div>`;
        const r = await api("candles", { pool, token: s.item.address, tf });
        if (!alive) return;
        if (!r.ok) {
          if (s.tab === "chart" && s.tf === tf) box.innerHTML = `<div class="msg">${esc(r.error)} <button class="pp" type="button" data-tf="${tf}" style="margin-left:6px">Try again</button></div>`;
          return;
        }
        s.candles.set(tf, { candles: r.candles, size: r.size, source: r.source });
      }
      if (s.tab !== "chart" || s.tf !== tf) return;
      const got = s.candles.get(tf);
      drawChart(box, got.candles, bd.querySelector(".readout"));
      const first = got.candles[0];
      const span = bd.querySelector(".span");
      if (span && first) {
        const from = new Date(first.time * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        const size = SIZE_NAME[got.size] || got.size || tf;
        span.textContent = tf === "all"
          ? `${got.source === "coin" ? "Every price CoinGecko has for this token" : "Every trade in its biggest pool"}, from ${from} to now, in ${size} candles.`
          : `The latest ${size} candles, from ${from}. All shows the whole record.`;
      }
    }

    // ------------------------------------------------ trade: buy or sell, in SOL or US dollars
    const MIN_SOL = 0.001;
    const KEEP_SOL = 0.01;
    const SOL_PRESETS = [0.1, 0.25, 0.5, 1];
    const USD_PRESETS = [10, 25, 50, 100];
    /** A number for the amount box: SOL to 4 places, dollars to 2. */
    const fix = (v, unit) => (Number.isFinite(v) && v > 0 ? String(Math.floor(v * (unit === "SOL" ? 1e4 : 100)) / (unit === "SOL" ? 1e4 : 100)) : "");
    const inUnit = (v, unit) => (unit === "SOL" ? `${amount(v)} SOL` : usd(v));

    /** Everything the trade form shows, worked out from what was typed, the prices and the wallet's balance. */
    function tradeNumbers() {
      const T = s.trade;
      const solPrice = Number(s.full?.solPrice) || null;
      const price = Number(s.full?.token?.price ?? s.item.price) || null;
      const decimals = s.full?.token?.decimals ?? T.bal?.decimals ?? null;
      const typed = Number(T.amount);
      const toSol = (v) => (T.unit === "SOL" ? v : solPrice ? v / solPrice : NaN);
      const fromSol = (v) => (T.unit === "SOL" ? v : solPrice ? v * solPrice : NaN);
      const bal = T.bal;
      const holdingRaw = bal?.raw != null ? BigInt(bal.raw) : null;
      const holding = holdingRaw != null ? Number(holdingRaw) / 10 ** (bal.decimals ?? decimals ?? 0) : null;
      const holdingSol = holding != null && price && solPrice ? (holding * price) / solPrice : null;
      const n = { solPrice, price, decimals, holding, holdingSol, toSol, fromSol, minUnit: fromSol(MIN_SOL) };
      if (T.side === "buy") {
        const sol = toSol(typed);
        const spend = bal ? Math.max(0, bal.sol - KEEP_SOL) : null;
        return { ...n, sol, lamports: sol > 0 ? Math.floor(sol * 1e9) : 0, spend, tooMuch: spend != null && sol > spend + 1e-9, tooLittle: sol > 0 && sol < MIN_SOL - 1e-12 };
      }
      let raw = BigInt(0);
      let sol = 0;
      if (T.pct && holdingRaw != null) {
        raw = (holdingRaw * BigInt(T.pct)) / BigInt(100);
        sol = holdingSol != null ? (holdingSol * T.pct) / 100 : NaN;
      } else if (!T.pct) {
        sol = toSol(typed);
        if (price && solPrice && decimals != null && sol > 0) raw = BigInt(Math.floor(((sol * solPrice) / price) * 10 ** decimals));
      }
      return { ...n, sol, raw, tooMuch: !T.pct && holdingRaw != null && raw > holdingRaw, tooLittle: !T.pct && sol > 0 && sol < MIN_SOL - 1e-12 };
    }

    function balHtml(n) {
      const T = s.trade;
      if (T.wallet === undefined) return `<div class="bal"><span class="muted">Available: <span class="wait"></span></span></div>`;
      if (!T.wallet) {
        return `<div class="box"><p style="font-weight:700">See what you can trade</p>
          <p class="note" style="margin-top:2px">Add your wallet address. Only the public address is kept. Opening Zolvy with your wallet connected fills it in by itself.</p>
          <div class="row" style="margin-top:8px"><input id="zwal" class="in mono" autocomplete="off" spellcheck="false" placeholder="Your Solana wallet address" aria-label="Your Solana wallet address"><button class="btn alt" type="button" data-act="save-wallet">Save</button></div>
          <p class="note err" data-wal-note></p></div>`;
      }
      if (!T.bal) return `<div class="bal"><span class="muted">Available: ${T.balError ? `<span class="err">${esc(T.balError)}</span>` : `<span class="wait"></span>`}</span>${T.balError ? `<button class="pp" type="button" data-act="refresh-bal">Try again</button>` : ""}</div>`;
      const left = T.side === "buy"
        ? `${amount(T.bal.sol)} SOL${n.solPrice ? ` <span class="muted">(${usd(T.bal.sol * n.solPrice)})</span>` : ""}`
        : `${amount(n.holding ?? 0)} ${esc(s.item.symbol)}${n.holdingSol != null ? ` <span class="muted">(${inUnit(n.fromSol(n.holdingSol), T.unit)})</span>` : ""}`;
      const shares = T.side === "buy" ? [["Min", "min"], ["25%", 25], ["50%", 50], ["75%", 75], ["Max", 100]] : [["Min", "min"], ["Max", 100]];
      return `<div class="bal"><span>Available: <b>${left}</b></span></div>
        <div class="pills" role="group" aria-label="Amount from the balance">${shares.map(([l, v]) => `<button class="pp" type="button" data-share="${v}">${l}</button>`).join("")}</div>
        <p class="note" style="margin-top:6px">Min is ${inUnit(n.minUnit, T.unit)}.${T.side === "buy" ? " Max keeps 0.01 SOL back for network fees." : ""} Wallet ${esc(short(T.wallet))} <button class="linkb" type="button" data-act="change-wallet" style="margin-left:6px">Change</button><button class="linkb" type="button" data-act="refresh-bal" style="margin-left:12px">Read again</button></p>`;
    }

    function quoteHtml() {
      const T = s.trade;
      if (T.quoting) return `<div class="box"><span class="spin" aria-hidden="true"></span> <span class="muted">Asking Jupiter</span></div>`;
      const q = T.quote;
      if (!q) return "";
      if (q.error) return `<div class="box err">${esc(q.error)}</div>`;
      const moves = fin(q.impact) ? `Your ${q.side === "buy" ? "buy" : "sale"} moves the price ${Math.abs(q.impact) < 0.01 ? "under 0.01%" : `${Math.abs(q.impact).toFixed(2)}%`}. ` : "";
      if (q.side === "sell") {
        return `<div class="box"><div class="muted small">You get about</div><div class="big">${amount(q.sol)} SOL</div>
          <div class="small" style="margin-top:4px">${fin(q.usd) ? `About ${usd(q.usd)}. ` : ""}${moves}</div>
          <div class="muted small" style="margin-top:6px">Quote from Jupiter, not a trade.</div></div>`;
      }
      const loss = fin(q.usdBack) && fin(q.usdIn) && q.usdIn > 0 ? ((q.usdBack - q.usdIn) / q.usdIn) * 100 : null;
      return `<div class="box"><div class="muted small">You get about</div><div class="big">${amount(q.tokens)} ${esc(s.item.symbol)}</div>
        ${moves ? `<div class="small" style="margin-top:4px">${moves}</div>` : ""}
        ${fin(q.usdBack) ? `<div class="small" style="margin-top:6px">Selling it straight back would return about <b>${usd(q.usdBack)}</b>${loss != null ? ` (<span class="${loss < -5 ? "walk" : loss < -2 ? "slow" : ""}">${pct(loss)}</span>)` : ""}.</div>` : ""}
        <div class="muted small" style="margin-top:6px">Quote from Jupiter, not a trade.</div></div>`;
    }

    function tradeTab(bd) {
      const T = s.trade;
      const sym = esc(s.item.symbol);
      const presets = T.side === "buy"
        ? (T.unit === "SOL" ? SOL_PRESETS : USD_PRESETS).map((v) => `<button class="pp" type="button" data-preset="${v}" aria-pressed="${!T.pct && Number(T.amount) === v}">${T.unit === "SOL" ? `${v} SOL` : `$${v}`}</button>`).join("")
        : [25, 50, 75, 100].map((v) => `<button class="pp" type="button" data-pct="${v}" aria-pressed="${T.pct === v}">${v === 100 ? "All" : `${v}%`}</button>`).join("");
      bd.innerHTML = `<div class="seg2" role="group" aria-label="Buy or sell">
          <button type="button" class="buy" data-side="buy" aria-pressed="${T.side === "buy"}">Buy ${sym}</button>
          <button type="button" class="sell" data-side="sell" aria-pressed="${T.side === "sell"}">Sell ${sym}</button>
        </div>
        <div class="row" style="justify-content:space-between;margin-top:14px">
          <label class="lab" for="zamt" style="margin:0">${T.side === "buy" ? "You pay" : "You sell, worth"}</label>
          <div class="seg3" role="group" aria-label="Amount in"><button type="button" data-unit="SOL" aria-pressed="${T.unit === "SOL"}">SOL</button><button type="button" data-unit="USD" aria-pressed="${T.unit === "USD"}">USD</button></div>
        </div>
        <div class="amt">${T.unit === "USD" ? "<span>$</span>" : ""}<input id="zamt" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(T.amount)}" aria-label="Amount in ${T.unit === "SOL" ? "SOL" : "US dollars"}">${T.unit === "SOL" ? "<span>SOL</span>" : ""}</div>
        <p class="note" data-conv style="margin-top:4px;min-height:17px"></p>
        <div class="pills" role="group" aria-label="${T.side === "buy" ? "Amount" : "Share of your holding"}">${presets}</div>
        <div data-bal></div>
        <div data-warn></div>
        <div data-quote>${quoteHtml()}</div>
        <div class="acts"><button class="btn ${T.side}" type="button" data-act="trade">${T.side === "buy" ? "Buy" : "Sell"} ${sym} in Zolvy ${ICON.out}</button></div>
        <p class="note">Zolvy Check never signs or sends anything. Zolvy opens with this trade filled in, after the full check, and you sign in your own wallet.</p>`;
      bd.querySelector("#zamt").addEventListener("input", (e) => {
        T.amount = String(e.target.value).replace(/[^0-9.]/g, "").slice(0, 12);
        if (e.target.value !== T.amount) e.target.value = T.amount;
        T.pct = null;
        for (const b of bd.querySelectorAll("[data-pct],[data-preset]")) b.setAttribute("aria-pressed", String(b.dataset.preset != null && Number(b.dataset.preset) === Number(T.amount)));
        tradeRefresh(true);
      });
      tradeRefresh(!T.quote);
      if (T.wallet === undefined || (T.wallet && !T.bal && !T.balError)) loadBalance();
    }

    /** Redraws the parts of the trade form that follow the numbers, and asks for a new quote when wanted. */
    function tradeRefresh(requote = false) {
      const bd = el.querySelector(".bd");
      if (!bd || s.tab !== "trade" || !bd.querySelector("[data-bal]")) return;
      const T = s.trade;
      const n = tradeNumbers();
      const conv = bd.querySelector("[data-conv]");
      conv.textContent = n.sol > 0 && Number.isFinite(n.sol) ? (T.unit === "SOL" ? (n.solPrice ? `About ${usd(n.sol * n.solPrice)}` : "") : `About ${amount(n.sol)} SOL`) : "";
      bd.querySelector("[data-bal]").innerHTML = balHtml(n);
      bd.querySelector("[data-warn]").innerHTML = n.tooMuch
        ? `<div class="box"><b class="slow">That is more than this wallet ${T.side === "buy" ? "can spend" : "holds"}.</b> ${T.side === "buy" ? `It can spend ${inUnit(n.fromSol(n.spend ?? 0), T.unit)}.` : ""} Tap Max.</div>`
        : n.tooLittle ? `<div class="box"><b class="slow">That is below the smallest trade</b> of ${inUnit(n.minUnit, T.unit)}. Tap Min or type more.</div>` : "";
      const ready = T.side === "buy" ? n.sol > 0 : n.raw > BigInt(0);
      bd.querySelector('[data-act="trade"]').disabled = !ready || n.tooMuch || n.tooLittle;
      if (requote) {
        // The old quote no longer matches the amount, so it goes at once instead of showing stale numbers.
        T.quote = null;
        T.quoting = ready && !n.tooLittle && !(T.side === "sell" && n.tooMuch);
        bd.querySelector("[data-quote]").innerHTML = quoteHtml();
        clearTimeout(quoteTimer);
        quoteTimer = setTimeout(tradeQuote, 450);
      }
    }

    async function tradeQuote() {
      const T = s.trade;
      const n = tradeNumbers();
      const slot = () => el.querySelector("[data-quote]");
      const ask = T.side === "buy" ? (n.lamports >= 1000 ? { lamports: n.lamports } : null) : n.raw > BigInt(0) ? { raw: n.raw.toString() } : null;
      if (!ask || n.tooLittle || (T.side === "sell" && n.tooMuch)) {
        T.quote = null;
        T.quoting = false;
        if (slot()) slot().innerHTML = "";
        return;
      }
      const key = JSON.stringify([T.side, ask]);
      T.qkey = key;
      T.quoting = true;
      if (slot()) slot().innerHTML = quoteHtml();
      const r = await api("quote", { address: s.item.address, side: T.side, ...ask });
      if (!alive || T.qkey !== key) return;
      T.quoting = false;
      T.quote = r.ok ? { ...r.quote, side: T.side, usdIn: n.solPrice ? n.sol * n.solPrice : null } : { error: r.error };
      if (slot()) slot().innerHTML = quoteHtml();
    }

    async function loadBalance(fresh = false) {
      const T = s.trade;
      T.balError = null;
      if (T.wallet) T.bal = null;
      tradeRefresh();
      const r = await api("balance", { mint: s.item.address, fresh });
      if (!alive) return;
      if (!r.ok) {
        T.balError = r.error;
        T.wallet = T.wallet ?? null;
      } else {
        T.wallet = r.wallet;
        T.bal = r.wallet ? { sol: r.sol, raw: r.raw, decimals: r.decimals } : null;
      }
      tradeRefresh(T.side === "sell");
    }

    function askTab(bd) {
      if (!talk) {
        talk = document.createElement("div");
        chat(talk, {
          context: { symbol: s.item.symbol, address: s.item.address },
          suggestions: ["Is it safe to buy?", "Why this risk score?", "Who holds most of it?", "How much do I get for $20?"],
          placeholder: `Ask about ${s.item.symbol}`,
          onToken: (a) => swap(a),
        });
      }
      bd.innerHTML = "";
      bd.append(talk);
    }

    function moreTab() {
      const a = esc(s.item.address);
      const w = s.watch || {};
      const usdPrice = s.full?.token?.price ?? s.item.price;
      const c = cur();
      const price = fin(usdPrice) ? Number(usdPrice) * per() : null;
      // An alert saved in another money than the one chosen now is shown as it was saved, and replaced when saved again.
      const same = (w.cur || "USD") === c;
      const kept = !same && (fin(w.above) || fin(w.below)) ? `Saved in ${w.cur || "USD"}: ${[fin(w.above) ? `above ${fiat(w.above, w.cur || "USD")}` : "", fin(w.below) ? `below ${fiat(w.below, w.cur || "USD")}` : ""].filter(Boolean).join(", ")}. Saving again sets them in ${c}.` : "";
      const places = [
        ["The full check", `/t/${a}#checks`, "Every check with the numbers behind it"],
        ["Chart and live trades", `/t/${a}#chart`, "Candles, the latest buys and sells"],
        ["Holders", `/t/${a}#holders`, "Who holds it and how the supply is split"],
        ["Who made money", `/t/${a}#traders`, "The traders who did best on it"],
        ["Pools", `/t/${a}#pools`, "Where it trades and how much money sits there"],
        ["About the project", `/t/${a}#about`, "Links, description and how it launched"],
        ["Trade with your wallet", `/t/${a}?side=buy&sol=0.1#swap`, "Buy or sell in Zolvy. You sign in your own wallet"],
        ["Everything else in Zolvy", "/", "Markets, launchpad, smart money, wallet and more"],
      ];
      return `<h3 class="sec" style="margin-top:0">Alerts on this computer</h3>
        <p class="note" style="margin-top:0">A notice pops up while the browser is open. Setting one also adds ${esc(s.item.symbol)} to your watchlist.</p>
        ${kept ? `<p class="note">${esc(kept)}</p>` : ""}
        <label class="lab" for="zab">When the price goes above${c !== "USD" ? `, in ${c}` : ""}</label>
        <div class="row"><input class="in" id="zab" inputmode="decimal" autocomplete="off" placeholder="Now ${esc(fiat(price, c))}" value="${same && fin(w.above) ? esc(w.above) : ""}"></div>
        <div class="pills">${[["+10%", 1.1], ["+25%", 1.25], ["+50%", 1.5], ["×2", 2]].map(([n, f]) => `<button class="pp" type="button" data-set="zab" data-f="${f}">${n}</button>`).join("")}</div>
        <label class="lab" for="zbe">When the price goes below${c !== "USD" ? `, in ${c}` : ""}</label>
        <div class="row"><input class="in" id="zbe" inputmode="decimal" autocomplete="off" placeholder="Now ${esc(fiat(price, c))}" value="${same && fin(w.below) ? esc(w.below) : ""}"></div>
        <div class="pills">${[["-10%", 0.9], ["-25%", 0.75], ["-50%", 0.5]].map(([n, f]) => `<button class="pp" type="button" data-set="zbe" data-f="${f}">${n}</button>`).join("")}</div>
        <div class="sw" style="margin-top:8px"><span id="zchg">When the answer changes, for example from Clear to Slow down</span><button class="switch" type="button" role="switch" aria-labelledby="zchg" aria-checked="${s.watch ? w.changes !== false : true}" data-act="changes"><i></i></button></div>
        <div class="acts"><button class="btn main" type="button" data-act="alert">Save alerts</button>${s.watch && (fin(w.above) || fin(w.below)) ? `<button class="btn alt" type="button" data-act="clear-alerts">Remove price alerts</button>` : ""}</div>
        <p class="note" data-alert-note>${c !== "USD" ? `Prices in ${c} at CoinGecko's rate, checked every minute. Change the money in Settings.` : ""}</p>
        <h3 class="sec">Open in Zolvy</h3>
        <ul class="list">${places.map(([name, path, sub]) => `<li><button class="lr" type="button" data-open="${path}"><span class="grow"><b>${name}</b><span class="sub">${sub}</span></span>${ICON.chev}</button></li>`).join("")}</ul>
        <h3 class="sec">Token address</h3>
        <div class="row"><span class="mono" style="flex:1">${a}</span><button class="ib" type="button" data-act="copy" aria-label="Copy the address">${ICON.copy}</button></div>`;
    }

    function renderWallet() {
      const r = s.wallet;
      const cells = r && !r.error
        ? [
          ["Worth now", money(r.valueUsd)], ["Profit taken", `<span class="${tone(r.realizedUsd)}">${signed(r.realizedUsd)}</span>`],
          ["Profit on paper", `<span class="${tone(r.unrealizedUsd)}">${signed(r.unrealizedUsd)}</span>`], ["Sales that made money", fin(r.winRate) ? `${Math.round(r.winRate)}%` : "No data"],
          ["Tokens traded", count(r.tokensTraded)], ["Hard to sell", fin(r.hardToSellPct) ? `${Math.round(r.hardToSellPct)}% of its value` : "No data"],
        ]
        : null;
      const held = (r?.holdings || []).filter((h) => fin(h.valueUsd)).slice(0, 8);
      el.innerHTML = `${plainHead("Wallet", short(address))}
        <div class="tabs" role="tablist">${[["check", "Report"], ["ask", "Ask"]].map(([id, n]) => `<button class="tab" type="button" role="tab" data-tab="${id}" aria-selected="${s.tab === id || (id === "check" && s.tab !== "ask")}">${n}</button>`).join("")}</div>
        <div class="bd" role="tabpanel"></div><div class="ft">${FOOT}</div>`;
      const bd = el.querySelector(".bd");
      if (s.tab === "ask") {
        if (!talk) {
          talk = document.createElement("div");
          chat(talk, { wallet: address, suggestions: ["How did this wallet do this week?", "What does it hold?", "Is it worth copying?"], placeholder: "Ask about this wallet", onToken: (a) => swap(a) });
        }
        bd.append(talk);
        return;
      }
      bd.innerHTML = `<p>${esc(KIND.wallet[1])}</p>
        ${!r ? `<span class="sk" style="height:110px;margin-top:12px"></span>` : r.error ? `<p class="err" style="margin-top:10px">${esc(r.error)}</p><div class="acts"><button class="btn alt" type="button" data-act="retry-wallet">Try again</button></div>` : r.empty ? `<p class="note">CoinGecko has no balance and no trades on record for this wallet.</p>` : `<dl class="grid">${cells.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`}
        ${held.length ? `<h3 class="sec">Biggest holdings</h3><ul class="list">${held.map((h) => `<li><button class="lr" type="button" data-token="${esc(h.address)}"><span class="grow"><b>${esc(h.symbol)}</b><span class="sub">Tap to check it</span></span><span class="r">${money(h.valueUsd)}<span class="sub ${tone(h.change24h)}" style="display:block">${pct(h.change24h)}</span></span></button></li>`).join("")}</ul>` : ""}
        <div class="acts"><button class="btn main" type="button" data-open="/w/${esc(address)}">Open the wallet in Zolvy ${ICON.out}</button><button class="btn alt" type="button" data-open="/versus?a=${esc(address)}">Compare it</button></div>`;
    }

    /** Shows another address in the same place, for a holding or a token the AI named. */
    function swap(next) {
      alive = false;
      el.replaceChildren();
      el.onclick = null;
      const again = mount(el, { address: next, close, back, minimize, onItem });
      handle.swapped = again;
    }

    async function load(force = false) {
      if (!s.money) {
        void api("money").then((m) => {
          if (!alive || !m?.ok) return;
          s.money = m;
          render();
        });
      }
      if (!s.item || s.item.error || force) {
        s.item = null;
        render();
        const r = await api("check", { addresses: [address], remember: true, force });
        if (!alive) return;
        s.item = r.ok ? r.items[0] : { address, error: r.error };
        onItem?.(address, s.item);
      }
      render();
      const it = s.item;
      if (it.error) return;
      if (it.found) {
        const [full, w] = await Promise.all([api("token", { address: it.address }), api("watch-get", { address: it.address })]);
        if (!alive) return;
        if (full.ok) s.full = full.data;
        s.watch = w.ok ? w.item : null;
        render();
      } else if (it.kind === "wallet") {
        const w = await api("wallet", { address });
        if (!alive) return;
        s.wallet = w.ok ? w.report : { error: w.error };
        render();
      }
    }

    el.onclick = async (e) => {
      const t = e.target.closest("button, a");
      if (!t || !el.contains(t) || (talk && talk.contains(t) && !t.dataset.tab)) return;
      const d = t.dataset;
      if (d.tab) {
        s.tab = d.tab;
        if (!s.item?.found) return renderWallet();
        return body();
      }
      if (d.open) return open(d.open);
      if (d.token) return swap(d.token);
      if (d.tf) {
        s.tf = d.tf;
        if (d.tf && t.textContent === "Try again") s.candles.delete(d.tf);
        return body();
      }
      const T = s.trade;
      if (d.side) {
        if (T.side === d.side) return;
        T.side = d.side;
        T.pct = null;
        T.amount = d.side === "buy" ? (T.unit === "SOL" ? "0.1" : "10") : "";
        T.quote = null;
        return body();
      }
      if (d.unit) {
        if (T.unit === d.unit) return;
        const solPrice = Number(s.full?.solPrice) || null;
        const v = Number(T.amount);
        if (!solPrice) return;
        // Rounded, not cut, so a minimum stays a minimum in the other unit.
        const f = d.unit === "SOL" ? 1e4 : 100;
        T.amount = v > 0 ? String(Math.round((d.unit === "USD" ? v * solPrice : v / solPrice) * f) / f) : T.amount;
        T.unit = d.unit;
        return body();
      }
      if (d.preset) {
        T.pct = null;
        T.amount = d.preset;
        el.querySelector("#zamt").value = T.amount;
        for (const b of el.querySelectorAll("[data-preset]")) b.setAttribute("aria-pressed", String(b === t));
        return tradeRefresh(true);
      }
      if (d.pct || d.share) {
        const n = tradeNumbers();
        const v = d.pct ?? d.share;
        if (v === "min") {
          T.pct = null;
          T.amount = T.unit === "SOL" ? String(MIN_SOL) : String(Math.ceil(n.minUnit * 100) / 100);
        } else if (T.side === "sell") {
          if (!T.bal) {
            const note = el.querySelector("[data-wal-note]");
            if (note) note.textContent = "Add your wallet address first, so Zolvy knows how much you hold.";
            return;
          }
          T.pct = Number(v);
          T.amount = n.holdingSol != null ? fix(n.fromSol((n.holdingSol * T.pct) / 100), T.unit) : "";
        } else {
          if (n.spend == null) return;
          T.pct = null;
          T.amount = fix(n.fromSol((n.spend * Number(v)) / 100), T.unit);
        }
        el.querySelector("#zamt").value = T.amount;
        for (const b of el.querySelectorAll("[data-pct],[data-preset]")) b.setAttribute("aria-pressed", String(b.dataset.pct != null ? Number(b.dataset.pct) === T.pct : !T.pct && Number(b.dataset.preset) === Number(T.amount)));
        return tradeRefresh(true);
      }
      if (d.ck) {
        if (s.open.has(d.ck)) s.open.delete(d.ck);
        else s.open.add(d.ck);
        const y = el.querySelector(".bd").scrollTop;
        body();
        el.querySelector(".bd").scrollTop = y;
        return;
      }
      if (d.set) {
        const price = Number(s.full?.token?.price ?? s.item.price) * per();
        if (fin(price)) el.querySelector(`#${d.set}`).value = String(Number((price * Number(d.f)).toPrecision(4)));
        return;
      }
      const act = d.act;
      if (act === "close") return close?.();
      if (act === "min") return minimize?.();
      if (act === "back") return back?.();
      if (act === "retry") return load(true);
      if (act === "retry-wallet") {
        s.wallet = null;
        render();
        return load();
      }
      if (act === "copy") {
        const ok = await copy(s.item?.address || address);
        t.setAttribute("aria-label", ok ? "Copied" : "Copy did not work");
        t.style.color = ok ? "var(--up)" : "var(--caution)";
        setTimeout(() => (t.style.color = ""), 1200);
        return;
      }
      if (act === "trade") {
        const q = T.side === "buy" ? `side=buy&${T.unit === "SOL" ? "sol" : "usd"}=${T.amount}` : T.pct ? `side=sell&pct=${T.pct}` : `side=sell&${T.unit === "SOL" ? "sol" : "usd"}=${T.amount}`;
        return open(`/t/${s.item.address}?${q}#swap`);
      }
      if (act === "save-wallet") {
        const w = String(el.querySelector("#zwal")?.value || "").trim();
        const note = el.querySelector("[data-wal-note]");
        if (!isKey(w)) {
          if (note) note.textContent = "That is not a Solana address. It is 32 to 44 letters and numbers.";
          return;
        }
        const r = await api("set-settings", { patch: { wallet: w } });
        if (!r.ok) {
          if (note) note.textContent = r.error;
          return;
        }
        T.wallet = w;
        return loadBalance(true);
      }
      if (act === "change-wallet") {
        T.wallet = null;
        T.bal = null;
        return tradeRefresh();
      }
      if (act === "refresh-bal") return loadBalance(true);
      if (act === "watch") {
        const r = await api("watch-toggle", { item: s.item });
        if (r.ok) s.watch = r.item;
        return render();
      }
      if (act === "changes") {
        t.setAttribute("aria-checked", String(t.getAttribute("aria-checked") !== "true"));
        return;
      }
      if (act === "alert" || act === "clear-alerts") {
        const num = (id) => {
          // Rupiah, dong, yen and won have no cents, so any dot or comma there is a thousands mark (4.000 is four thousand).
          const typed = String(el.querySelector(id)?.value || "").replace(/[$\s]/g, "");
          const raw = WHOLE.has(cur()) ? typed.replace(/[.,]/g, "") : typed.replace(",", ".");
          const v = Number(raw);
          return raw && Number.isFinite(v) && v > 0 ? v : null;
        };
        const patch = act === "clear-alerts" ? { above: null, below: null } : { above: num("#zab"), below: num("#zbe"), cur: cur(), changes: el.querySelector('[data-act="changes"]').getAttribute("aria-checked") === "true" };
        const r = await api("watch-set", { item: s.item, patch });
        if (r.ok) s.watch = r.item;
        render();
        const note = el.querySelector("[data-alert-note]");
        if (note) note.textContent = !r.ok ? r.error : act === "clear-alerts" ? "Price alerts removed." : "Saved. You get a notice on this computer when it happens.";
      }
    };

    const handle = {
      address,
      destroy() {
        alive = false;
        (handle.swapped || {}).destroy?.();
      },
    };
    load();
    return handle;
  }

  globalThis.ZolvyUI = { isKey, keysIn, NOT_A_TOKEN, KEY_RE, api, open, copy, esc, usd, money, fiat, LOCALE, pct, tone, count, short, prose, MARK, LOGO, ICON, CSS, CHIP_CSS, KIND, chipLabel, pillLabel, chat, mount, openHere: null };
})();
