import type { NextRequest } from "next/server";
import qrcode from "qrcode-generator";
import { money, payQuery, readPayLink } from "@/lib/pay";
import { SITE_URL } from "@/lib/site";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** A printable page for a shop counter: the shop's name, the price and a large QR code that opens the checkout. */
export async function GET(request: NextRequest) {
  const link = readPayLink((k) => request.nextUrl.searchParams.get(k));
  if (!link) return new Response("This payment link is not complete.", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  const url = `${SITE_URL.replace(/\/$/, "")}/pay/c?${payQuery(link)}`;
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const size = qr.getModuleCount();
  let path = "";
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(`${link.label}: pay with any Solana token`)}</title>
<style>
*{box-sizing:border-box;margin:0}body{font:16px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#14162B;background:#F4F5FB;font-variant-numeric:tabular-nums}
.sheet{max-width:560px;margin:24px auto;background:#fff;border-radius:14px;padding:40px 36px;text-align:center}
.shop{font-size:28px;font-weight:800;letter-spacing:-.01em}.price{font-size:48px;font-weight:800;margin-top:8px}.item{color:#5A5F7A;margin-top:4px}
svg{width:100%;max-width:380px;margin:24px auto 8px;display:block}.scan{font-size:22px;font-weight:700}.how{color:#5A5F7A;margin-top:8px}
.foot{margin-top:24px;color:#5A5F7A;font-size:13px}.print{display:block;margin:0 auto 32px;min-height:48px;padding:0 24px;border:0;border-radius:999px;background:#2B3FE0;color:#fff;font:600 16px system-ui,sans-serif;cursor:pointer}
@media print{body{background:#fff}.sheet{margin:0 auto;padding:24px}.print{display:none}}
</style></head><body>
<main class="sheet"><p class="shop">${esc(link.label)}</p><p class="price">${esc(link.amount > 0 ? money(link.amount, link.cur) : "Any amount")}</p>${link.item ? `<p class="item">For ${esc(link.item)}</p>` : ""}
<svg role="img" aria-label="QR code to pay" viewBox="-4 -4 ${size + 8} ${size + 8}"><rect x="-4" y="-4" width="${size + 8}" height="${size + 8}" fill="#fff"/><path d="${path}" fill="#14162B"/></svg>
<p class="scan">Scan to pay with any Solana token</p>
<p class="how">SOL, USDC, BONK, JUP or any token with enough pool money. It is swapped on the way and ${esc(link.label)} receives USDC.</p>
<p class="foot">Checkout by Zolvy. Live rates powered by CoinGecko API.</p></main>
<button class="print" type="button" onclick="window.print()">Print this poster</button>
</body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
