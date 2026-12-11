"use client";

export type ShareCard = { title: string; big: string; tone: "up" | "down" | "flat"; lines: string[] };

const COLORS = { up: "#3DCB8A", down: "#F0616D", flat: "#F1F2FA" } as const;

/**
 * Draws a 1200 by 630 picture of a result and hands it to the phone's share sheet.
 * Where sharing files is not possible it downloads the picture instead.
 */
export async function shareCard(card: ShareCard): Promise<"shared" | "saved"> {
  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue("--font-unbounded").trim() || "sans-serif";
  const body = root.getPropertyValue("--font-figtree").trim() || "sans-serif";
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the picture.");

  ctx.fillStyle = "#0F1020";
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = "#191B30";
  ctx.beginPath();
  ctx.roundRect(40, 40, 1120, 550, 28);
  ctx.fill();

  ctx.fillStyle = "#4F62FF";
  ctx.beginPath();
  ctx.roundRect(88, 88, 64, 64, 18);
  ctx.fill();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(108, 109);
  ctx.lineTo(132, 109);
  ctx.lineTo(108, 131);
  ctx.lineTo(132, 131);
  ctx.stroke();
  ctx.fillStyle = "#F1F2FA";
  ctx.font = `700 40px ${display}`;
  ctx.fillText("Zolvy", 172, 134);

  ctx.fillStyle = "#9EA3BF";
  ctx.font = `500 34px ${body}`;
  ctx.fillText(card.title, 88, 250);

  ctx.fillStyle = COLORS[card.tone];
  let size = 120;
  ctx.font = `700 ${size}px ${display}`;
  while (ctx.measureText(card.big).width > 1020 && size > 48) {
    size -= 8;
    ctx.font = `700 ${size}px ${display}`;
  }
  ctx.fillText(card.big, 88, 390);

  ctx.fillStyle = "#F1F2FA";
  ctx.font = `500 30px ${body}`;
  card.lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, 88, 460 + i * 44));

  ctx.fillStyle = "#9EA3BF";
  ctx.font = `400 24px ${body}`;
  ctx.fillText("Estimated from onchain trades. Data by CoinGecko.", 88, 558);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture could not be made.");
  const file = new File([blob], "zolvy-pnl.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: card.title });
    return "shared";
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "zolvy-pnl.png";
  link.click();
  URL.revokeObjectURL(url);
  return "saved";
}
