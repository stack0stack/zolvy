import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Basic hardening for every response. No frame blocking: the browser extension shows the app in its side panel.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The camera is for scanning an address from a QR code in the search box.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    market: { stale: 30, revalidate: 30, expire: 300 },
    mood: { stale: 600, revalidate: 600, expire: 3600 },
    // Live boards that people watch move: served for 12 seconds, never older than a minute.
    live: { stale: 30, revalidate: 12, expire: 60 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
