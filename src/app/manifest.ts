import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "RepHub",
    short_name: "RepHub",
    lang: "pt-BR",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1d3f8f",
    icons: [
      { src: "/logo/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/logo/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/logo/icone-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
