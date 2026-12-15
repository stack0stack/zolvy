const SUB = "₀₁₂₃₄₅₆₇₈₉";

/** USD price. Tiny prices use compact zeros: $0.0₅1876 */
export function usd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "No price";
  const abs = Math.abs(value);
  if (abs === 0) return "$0.00";
  if (abs >= 1) {
    return value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (abs >= 0.0001) {
    return "$" + value.toLocaleString("en-US", { minimumSignificantDigits: 4, maximumSignificantDigits: 4 });
  }
  const zeros = Math.max(0, -Math.floor(Math.log10(abs)) - 1);
  const digits = Math.round(abs * 10 ** (zeros + 4)).toString().padStart(4, "0").slice(0, 4);
  const sub = String(zeros).split("").map((d) => SUB[Number(d)]).join("");
  return `${value < 0 ? "-" : ""}$0.0${sub}${digits}`;
}

/** Compact USD for summaries: $1.24M */
export function usdCompact(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "No data";
  return value.toLocaleString("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });
}

export type Direction = "up" | "down" | "flat";

export function direction(pct: number | null | undefined): Direction {
  if (pct == null || !Number.isFinite(pct) || Math.abs(pct) < 0.005) return "flat";
  return pct > 0 ? "up" : "down";
}

/** Signed percent with a plain sign: +2.14% / -0.83%. The colour shows the direction; no triangle glyphs. */
export function percent(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return "No data";
  const d = direction(pct);
  const abs = Math.abs(pct);
  const body = abs >= 1000 ? abs.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 }) : abs.toFixed(2);
  if (d === "flat") return "0.00%";
  return d === "up" ? `+${body}%` : `-${body}%`;
}

export function shortAddress(address: string): string {
  return address.length > 10 ? `${address.slice(0, 4)}...${address.slice(-4)}` : address;
}
