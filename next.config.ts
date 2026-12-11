import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
