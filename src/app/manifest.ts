import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Zolvy",
    short_name: "Zolvy",
    description: "The Solana market in dollars, in plain words.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F5FB",
    theme_color: "#2B3FE0",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
