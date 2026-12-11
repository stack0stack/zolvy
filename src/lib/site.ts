/**
 * The address the app is served from, for links that must be absolute (the sitemap, robots.txt,
 * share previews). Set SITE_URL when deploying; on Vercel the production address is used by itself.
 */
export const SITE_URL =
  process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
