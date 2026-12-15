import type { NextRequest } from "next/server";
import { isAddress } from "@/lib/address";
import { runChecks, sellable } from "@/lib/checks";
import { exitLevel } from "@/lib/exit";
import { usd } from "@/lib/format";
import { getToken } from "@/lib/onchain";
import { SITE_URL } from "@/lib/site";

type Context = { params: Promise<{ address: string }> };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** Colours from DESIGN.md, light and dark. */
const THEMES = {
  light: { card: "#FFFFFF", raised: "#E9EBF5", text: "#14162B", muted: "#5A5F7A", brand: "#2B3FE0", up: "#0B7A4B", down: "#C4283A", caution: "#8A5A00", line: "#E1E3EF" },
  dark: { card: "#191B30", raised: "#24273F", text: "#F1F2FA", muted: "#9EA3BF", brand: "#97A3FF", up: "#3DCB8A", down: "#F0616D", caution: "#F2C14B", line: "#2A2D47" },
};

function vars(t: (typeof THEMES)["light"]) {
  return Object.entries(t).map(([k, v]) => `--${k}:${v}`).join(";");
}

/**
 * A small card any website can put in an iframe: a Solana token's price, its 24 hour move and Zolvy's answer before
 * buying. It reloads itself every minute. Clicking it opens the token in Zolvy.
 */
export async function GET(request: NextRequest, { params }: Context) {
  const { address } = await params;
  const theme = request.nextUrl.searchParams.get("theme");
  const site = SITE_URL.replace(/\/$/, "");
  const token = isAddress(address) ? await getToken(address).catch(() => null) : null;
  const css = theme === "dark" ? `:root{${vars(THEMES.dark)}}` : theme === "light" ? `:root{${vars(THEMES.light)}}` : `:root{${vars(THEMES.light)}}@media (prefers-color-scheme:dark){:root{${vars(THEMES.dark)}}}`;
  let body: string;
  if (!token) {
    body = `<a class="card" href="${site}" target="_blank" rel="noopener"><p class="name">No Solana token at this address.</p><p class="foot">Zolvy</p></a>`;
  } else {
    const { verdict } = runChecks(token);
    const change = token.pool?.change.h24 ?? null;
    const dir = change == null || Math.abs(change) < 0.005 ? "flat" : change > 0 ? "up" : "down";
    const arrow = dir === "flat" ? "" : `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="${dir === "up" ? "M6 2l4 6H2z" : "M6 10L2 4h8z"}" fill="currentColor"/></svg>`;
    const pct = change == null ? "No 24h move" : `${change > 0 ? "+" : change < 0 ? "\u2212" : ""}${Math.abs(change).toFixed(2)}% 24h`;
    const tone = verdict.level === "clear" ? "up" : verdict.level === "slow" ? "caution" : "down";
    const exit = exitLevel(sellable(token));
    const logo = token.image ? `<img src="${esc(token.image)}" alt="" width="36" height="36">` : `<span class="letter">${esc(token.symbol.slice(0, 1))}</span>`;
    body = `<a class="card" href="${site}/t/${address}" target="_blank" rel="noopener" aria-label="${esc(`${token.symbol} on Zolvy: ${verdict.label}`)}">
<div class="row">${logo}<div class="grow"><p class="sym">${esc(token.symbol)}</p><p class="name">${esc(token.name)}</p></div>
<div class="right"><p class="price">${esc(usd(token.price))}</p><p class="chg ${dir}">${arrow}${esc(pct)}</p></div></div>
<div class="row meta"><span class="pill ${tone}">${esc(verdict.label)}</span>${exit ? `<span class="exit">${esc(exit.label)}</span>` : ""}</div>
<p class="foot">Checked by Zolvy. Powered by CoinGecko API.</p></a>`;
  }
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60"><title>${esc(token ? `${token.symbol} on Zolvy` : "Zolvy")}</title>
<style>${css}
*{box-sizing:border-box;margin:0}html,body{background:transparent}body{font:14px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--text);font-variant-numeric:tabular-nums}
.card{display:block;background:var(--card);border-radius:14px;padding:12px 14px;color:inherit;text-decoration:none;border:1px solid var(--line);max-width:420px}
.card:focus-visible{outline:2px solid var(--brand);outline-offset:2px}.row{display:flex;align-items:center;gap:10px}.grow{flex:1;min-width:0}
img,.letter{width:36px;height:36px;border-radius:50%;flex:none;background:var(--raised)}.letter{display:grid;place-items:center;font-weight:600}
.sym{font-weight:700;font-size:16px}.name{color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.right{text-align:right}.price{font-weight:700;font-size:16px}.chg{font-size:13px;display:inline-flex;align-items:center;gap:3px;color:var(--muted)}
.chg.up{color:var(--up)}.chg.down{color:var(--down)}.meta{margin-top:10px;gap:8px}.pill{font-weight:700;font-size:13px;padding:3px 10px;border-radius:999px;background:var(--raised)}
.pill.up{color:var(--up)}.pill.caution{color:var(--caution)}.pill.down{color:var(--down)}.exit{color:var(--muted);font-size:13px}
.foot{margin-top:8px;color:var(--muted);font-size:12px}</style></head><body>${body}</body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=30" } });
}
