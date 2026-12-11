import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";

/** Share cards are 1200 by 630, the size X, Telegram and Discord show in full. */
export const OG_SIZE = { width: 1200, height: 630 };

/** The dark theme's colors from DESIGN.md. Cards are always dark so they stand out in a light feed too. */
export const OG = {
  canvas: "#0F1020", card: "#191B30", raised: "#24273F", line: "#2A2D47", text: "#F1F2FA", muted: "#9EA3BF",
  brand: "#4F62FF", up: "#3DCB8A", caution: "#F2C14B", down: "#F0616D",
} as const;

/** The color of each answer, as on the token page. */
export const ANSWER_COLOR = { clear: OG.up, slow: OG.caution, walk: OG.down } as const;

const fontDir = join(process.cwd(), "assets", "fonts");

/** Figtree for text and Unbounded for headlines, the app's own type. Read once per server. */
export const ogFonts = Promise.all([
  readFile(join(fontDir, "figtree-latin-500-normal.woff")),
  readFile(join(fontDir, "figtree-latin-700-normal.woff")),
  readFile(join(fontDir, "unbounded-latin-700-normal.woff")),
]).then(([regular, bold, head]) => [
  { name: "Figtree", data: regular, weight: 500 as const, style: "normal" as const },
  { name: "Figtree", data: bold, weight: 700 as const, style: "normal" as const },
  { name: "Unbounded", data: head, weight: 700 as const, style: "normal" as const },
]);

/** The Zolvy mark: the Z on a brand square, from public/icon.svg. */
export function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ borderRadius: size * 0.22 }}>
      <rect width="48" height="48" fill="#2B3FE0" />
      <path d="M16.5 17.5h15L16.5 30.5h15" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** An answer as a pill in its color on a tint of it. */
export function Pill({ color, children, size = 30 }: { color: string; children: ReactNode; size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.4, padding: `${size * 0.42}px ${size * 0.9}px`, borderRadius: 999, background: `${color}26`, color, fontSize: size, fontWeight: 700 }}>
      <div style={{ width: size * 0.42, height: size * 0.42, borderRadius: 999, background: color }} />
      {children}
    </div>
  );
}

/** The frame every card shares: the dark canvas, the mark and name at the top, a line at the foot. */
export function Frame({ children, left, right }: { children: ReactNode; left: string; right: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: OG.canvas, color: OG.text, fontFamily: "Figtree", padding: "56px 72px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <Mark size={56} />
        <div style={{ fontFamily: "Unbounded", fontSize: 34, fontWeight: 700 }}>Zolvy</div>
      </div>
      <div style={{ flex: 1, width: "100%", display: "flex", flexDirection: "column", justifyContent: "center" }}>{children}</div>
      <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", gap: 32, fontSize: 24, color: OG.muted }}>
        <div style={{ display: "flex" }}>{left}</div>
        <div style={{ display: "flex" }}>{right}</div>
      </div>
    </div>
  );
}

/** A price for a card: dollars and cents from $1, otherwise four significant digits written out in full. */
export function cardPrice(price: number | null): string {
  if (price == null || !Number.isFinite(price)) return "";
  if (price >= 1) return `$${price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `$${price.toLocaleString("en-US", { maximumSignificantDigits: 4, maximumFractionDigits: 20 })}`;
}

/**
 * A token's logo as a data URL, or null. Only CoinGecko's own image hosts are asked, only PNG, JPEG or GIF is kept (what
 * the card renderer can draw), and a slow or missing logo never holds the card up.
 */
export async function logoData(url: string | null): Promise<string | null> {
  if (!url) return null;
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return null;
  }
  const allowed = target.protocol === "https:" && /(^|\.)(coingecko\.com|geckoterminal\.com)$/.test(target.hostname);
  if (!allowed) return null;
  try {
    const res = await fetch(target, { signal: AbortSignal.timeout(2500) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(png|jpeg|gif)/.test(type)) return null;
    const body = Buffer.from(await res.arrayBuffer());
    return body.byteLength < 600_000 ? `data:${type.split(";")[0]};base64,${body.toString("base64")}` : null;
  } catch {
    return null;
  }
}
