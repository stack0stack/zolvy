import { ImageResponse } from "next/og";
import { Frame, OG, OG_SIZE, ogFonts, Pill } from "@/lib/og";

export const alt = "Zolvy. Check a Solana token before you buy it. Every token gets one answer in plain words: Clear, Slow down or Walk away.";
export const size = OG_SIZE;
export const contentType = "image/png";

/** The card every Zolvy page shows when its link is shared. Built once at build time, so it names no address. */
export default async function Image() {
  return new ImageResponse(
    (
      <Frame left="Data from CoinGecko. Swaps through Jupiter." right="Web app and browser extension">
        <div style={{ fontFamily: "Unbounded", fontSize: 68, fontWeight: 700, lineHeight: 1.1, maxWidth: 1000 }}>Check a Solana token before you buy it</div>
        <div style={{ marginTop: 22, fontSize: 30, color: OG.muted, maxWidth: 1056 }}>Paste an address and get one answer in plain words, with the reasons.</div>
        <div style={{ marginTop: 40, display: "flex", gap: 20 }}>
          <Pill color={OG.up}>Clear</Pill>
          <Pill color={OG.caution}>Slow down</Pill>
          <Pill color={OG.down}>Walk away</Pill>
        </div>
      </Frame>
    ),
    { ...size, fonts: await ogFonts },
  );
}
