"use client";

import { ClipboardPaste, QrCode, ShieldCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useNavigate } from "./nav-progress";
import { useEffect, useRef, useState } from "react";
import { isAddress } from "@/lib/address";
import { TokenInput } from "./token-input";

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (options: { formats: string[] }) => Detector;

/** Pulls a Solana address out of pasted text, a link or a QR code payload. */
function findAddress(text: string): string | null {
  const direct = text.trim();
  if (isAddress(direct)) return direct;
  const match = text.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/);
  return match && isAddress(match[0]) ? match[0] : null;
}

/** From longest to shortest; the longest that fits the box is shown, so a phone never cuts one off mid-word. */
const HINTS = ["Type a letter, a name, or paste an address", "A token name or address", "Name or address"] as const;

export function TokenSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState(useSearchParams().get("q") ?? "");
  const [camera, setCamera] = useState<"off" | "on" | "unsupported" | "denied">("off");
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (camera !== "on") return;
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    if (!Ctor) return;
    const detector = new Ctor({ formats: ["qr_code"] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (s) => {
        stream = s;
        if (cancelled || !video.current) return;
        video.current.srcObject = s;
        await video.current.play();
        timer = setInterval(async () => {
          if (!video.current) return;
          const codes = await detector.detect(video.current).catch(() => []);
          const found = codes.map((c) => findAddress(c.rawValue)).find(Boolean);
          if (found) {
            navigate(`/t/${found}`);
          }
        }, 400);
      })
      .catch(() => {
        if (!cancelled) setCamera("denied");
      });
    return () => {
      cancelled = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera, navigate]);

  const address = findAddress(text);
  const query = text.trim();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (address) {
          navigate(`/t/${address}`);
        }
      }}
      className="rounded-card bg-card p-5"
    >
      <TokenInput
        id="scan-input"
        label="Token name or address"
        labelClass="font-semibold"
        placeholder={HINTS}
        value={text}
        onValue={setText}
        extract={findAddress}
        addressVerb="Check"
        onPick={(picked) => {
          const href = picked.kind === "coin" ? `/c/${picked.id}` : `/t/${picked.address}`;
          navigate(href);
        }}
      />
      <p className="mt-2 text-sm text-muted">Matches list as you type. Pick one to run the checks, or paste an address and press Check token.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={!address} className="press flex min-h-12 flex-1 basis-full items-center justify-center gap-2 rounded-full bg-brand px-6 font-semibold whitespace-nowrap text-white disabled:opacity-50 sm:basis-auto">
          <ShieldCheck aria-hidden="true" className="size-4" />
          Check token
        </button>
        <button
          type="button"
          onClick={async () => {
            const pasted = await navigator.clipboard.readText().catch(() => "");
            if (pasted) setText(pasted.slice(0, 200));
          }}
          className="press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-raised px-5 font-semibold whitespace-nowrap sm:flex-none"
        >
          <ClipboardPaste aria-hidden="true" className="size-4" />
          Paste
        </button>
        <button
          type="button"
          onClick={() => {
            const supported = "BarcodeDetector" in window && Boolean(navigator.mediaDevices?.getUserMedia);
            setCamera(camera === "on" ? "off" : supported ? "on" : "unsupported");
          }}
          className="press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-raised px-5 font-semibold whitespace-nowrap sm:flex-none"
        >
          <QrCode aria-hidden="true" className="size-4" />
          {camera === "on" ? "Close camera" : "Scan QR code"}
        </button>
      </div>
      {query.length >= 32 && !address && <p className="mt-3 text-sm text-down">That does not look like a Solana address. Check for missing characters.</p>}
      {camera === "on" && <video ref={video} muted playsInline className="mt-4 aspect-square w-full max-w-sm rounded-2xl bg-raised object-cover" />}
      {camera === "unsupported" && <p role="alert" className="mt-3 text-sm">This browser cannot read QR codes. Paste the address instead.</p>}
      {camera === "denied" && <p role="alert" className="mt-3 text-sm">The camera is blocked. Allow camera access for this site, or paste the address.</p>}
    </form>
  );
}
