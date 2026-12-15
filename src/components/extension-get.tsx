"use client";

// avoid-ai-design-ignore: I3 (DESIGN.md sets lucide as the icon set)
import { Download, Play, Send } from "lucide-react";
import { useState } from "react";

/**
 * The main action on the extension page. On a computer it is the download. A phone cannot add browser extensions, so
 * on a touch screen the main action sends this page's link to the reader's computer (the share sheet, or a copy where
 * there is none), and the download stays as a small link. The switch is made by CSS, so the first paint is right.
 */
export function GetExtension({ version, size }: { version: string | null; size: string | null }) {
  return (
    <div>
      <div className="pointer-coarse:hidden">
        <a href="/zolvy-check.zip" download className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 font-semibold text-white">
          <Download aria-hidden="true" className="size-4" />
          Download Zolvy Check
        </a>
        <p className="mt-2 text-[13px] text-muted">{[version && `Version ${version}`, size, "Chrome, Edge and Brave on a computer"].filter(Boolean).join(", ")}</p>
      </div>
      <div className="hidden pointer-coarse:block">
        <SendToComputer />
        <p className="mt-2 max-w-[44ch] text-[13px] text-muted">
          Zolvy Check runs in Chrome, Edge and Brave on a computer. Phones cannot add browser extensions, so open this page there.
        </p>
        <a href="/zolvy-check.zip" download className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-text underline underline-offset-2">
          Download the file anyway{size ? ` (${size})` : ""}
        </a>
      </div>
    </div>
  );
}

function SendToComputer() {
  const [note, setNote] = useState<string | null>(null);
  async function send() {
    const url = `${window.location.origin}/extension`;
    if (navigator.share) {
      // Closing the share sheet without picking anything is not an error worth showing.
      await navigator.share({ title: "Zolvy Check for your browser", text: "Open this on a computer to add Zolvy Check to Chrome, Edge or Brave.", url }).catch(() => undefined);
      return;
    }
    const copied = await navigator.clipboard?.writeText(url).then(() => true).catch(() => false);
    setNote(copied ? "Link copied. Paste it in a message to yourself, then open it on your computer." : `Copy this link and open it on your computer: ${url}`);
  }
  return (
    <>
      <button type="button" onClick={send} className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 font-semibold text-white">
        <Send aria-hidden="true" className="size-4" />
        Send this link to my computer
      </button>
      {note && <p role="status" className="mt-2 max-w-[44ch] text-sm font-semibold break-words">{note}</p>}
    </>
  );
}

/**
 * A GIF recorded from the extension. On a phone the still picture loads instead, with a Play button that fetches the
 * GIF only when tapped. Readers who turn motion off also get the still picture.
 */
export function Clip({ name, width, height, alt, eager = false }: { name: string; width: number; height: number; alt: string; eager?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const still = `/extension/${name}.png`;
  if (playing) {
    // The still stays behind the GIF while it loads, so the picture never goes blank.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/extension/${name}.gif`} width={width} height={height} alt={alt} decoding="async" style={{ backgroundImage: `url(${still})` }} className="block h-auto w-full bg-cover" />;
  }
  return (
    <div className="relative">
      <picture>
        <source srcSet={still} media="(prefers-reduced-motion: reduce), (max-width: 767px)" />
        <img src={`/extension/${name}.gif`} width={width} height={height} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" className="block h-auto w-full" />
      </picture>
      <button type="button" onClick={() => setPlaying(true)} className="press absolute bottom-3 left-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-text px-4 text-sm font-semibold text-canvas shadow-lg ring-1 ring-canvas/40 md:hidden">
        <Play aria-hidden="true" className="size-4" />
        Play the clip
      </button>
    </div>
  );
}
