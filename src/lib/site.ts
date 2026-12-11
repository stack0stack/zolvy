/**
 * The address the app is served from, for links that must be absolute (the sitemap, robots.txt,
 * share previews). Set SITE_URL when deploying; on Vercel the production address is used by itself.
 */
import type { Metadata } from "next";

export const SITE_TITLE = "Zolvy: check a Solana token before you buy it";
export const SITE_DESCRIPTION =
  "Paste a Solana token address and get one answer in plain words: Clear, Slow down or Walk away, with a risk score and the reasons. Then buy with your own wallet, watch it or set an alert.";

/**
 * The Open Graph and X card fields of a page, so its shared link shows its own title and line. A page that leaves out
 * image keeps the card from its opengraph-image file, or the site card from the root.
 */
export function shareMeta(title: string, description: string, image?: string): Pick<Metadata, "openGraph" | "twitter"> {
  const images = image ? { images: [image] } : {};
  return {
    openGraph: { type: "website", siteName: "Zolvy", locale: "en_US", title, description, ...images },
    twitter: { card: "summary_large_image", title, description, ...images },
  };
}

export const SITE_URL =
  process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
