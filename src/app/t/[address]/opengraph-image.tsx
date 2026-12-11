import { ImageResponse } from "next/og";
import { isAddress } from "@/lib/address";
import { runChecks } from "@/lib/checks";
import { ANSWER_COLOR, cardPrice, Frame, logoData, OG, OG_SIZE, ogFonts, Pill } from "@/lib/og";
import { getToken } from "@/lib/onchain";
import { SITE_URL } from "@/lib/site";

export const alt = "Zolvy's check of this Solana token: its answer (Clear, Slow down or Walk away), risk score out of 100 and price, from CoinGecko data.";
export const size = OG_SIZE;
export const contentType = "image/png";

/** A token's own share card: the token, its price, the answer in its color with the risk score, and why. */
export default async function Image({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const token = isAddress(address) ? await getToken(address).catch(() => null) : null;
  const fonts = await ogFonts;
  const host = new URL(SITE_URL).host;
  if (!token) {
    return new ImageResponse(
      (
        <Frame left="Data from CoinGecko" right={host}>
          <div style={{ fontFamily: "Unbounded", fontSize: 60, fontWeight: 700 }}>Check a Solana token before you buy it</div>
        </Frame>
      ),
      { ...size, fonts },
    );
  }
  const { verdict } = runChecks(token);
  const color = ANSWER_COLOR[verdict.level];
  const logo = await logoData(token.image);
  const summary = verdict.summary.length > 150 ? `${verdict.summary.slice(0, 147).trimEnd()}...` : verdict.summary;
  const symbol = token.symbol.length > 14 ? `${token.symbol.slice(0, 13)}...` : token.symbol;
  const name = token.name.length > 40 ? `${token.name.slice(0, 39)}...` : token.name;
  return new ImageResponse(
    (
      <Frame left="Data from CoinGecko. Not advice." right={host}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- the card renderer only draws plain img
            <img src={logo} width={112} height={112} alt="" style={{ borderRadius: 999 }} />
          ) : (
            <div style={{ width: 112, height: 112, borderRadius: 999, background: OG.raised, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 52, fontWeight: 700 }}>{symbol.slice(0, 1)}</div>
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
              <div style={{ fontFamily: "Unbounded", fontSize: 64, fontWeight: 700 }}>{symbol}</div>
              <div style={{ fontSize: 44, fontWeight: 700 }}>{cardPrice(token.price)}</div>
            </div>
            <div style={{ fontSize: 30, color: OG.muted }}>{`${name} on Solana`}</div>
          </div>
        </div>
        <div style={{ marginTop: 40, display: "flex", alignItems: "center", gap: 24 }}>
          <Pill color={color} size={48}>{verdict.label}</Pill>
          <div style={{ fontSize: 34, fontWeight: 700, color }}>{`Risk ${verdict.score} of 100`}</div>
        </div>
        <div style={{ marginTop: 26, fontSize: 30, color: OG.text, lineHeight: 1.35, maxWidth: 1040 }}>{summary}</div>
      </Frame>
    ),
    { ...size, fonts },
  );
}
