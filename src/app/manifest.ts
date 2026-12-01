import type { MetadataRoute } from "next";

// Web-App-Manifest (Next.js liefert es unter /manifest.webmanifest aus):
// Name und Icons, wenn man die Seite auf dem Handy „zum Startbildschirm“ hinzufügt.
// Icons erzeugt docs/logo/scripts/build_icons.py (Quelle: docs/logo/web/).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rushda",
    short_name: "Rushda",
    description:
      "Lernplattform für Arabisch, islamisches Wissen (Fiqh, Aqida) und mehr",
    lang: "de",
    start_url: "/",
    display: "standalone",
    background_color: "#0F1829",
    theme_color: "#0F1829",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
