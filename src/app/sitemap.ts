import type { MetadataRoute } from "next";
import { PAGES } from "@/components/menu";
import { SITE_URL } from "@/lib/site";

/** Every public page in the menu. Pages that only hold the reader's own things on this device are left out. */
const PRIVATE = new Set(["/settings", "/profile"]);

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.filter((p) => !PRIVATE.has(p.href)).map((p) => ({
    url: `${SITE_URL}${p.href === "/" ? "" : p.href}`,
    changeFrequency: p.href === "/" || p.href === "/scan" ? "hourly" : "daily",
    priority: p.href === "/" ? 1 : p.href === "/scan" ? 0.9 : 0.6,
  }));
}
