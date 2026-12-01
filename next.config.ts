import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Der E2E-Testserver (Port 3100) baut in einen eigenen Ordner, damit er nicht
  // mit dem normalen `pnpm dev` (Ordner .next) kollidiert. Siehe playwright.config.ts.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // `pnpm dev` liefert seine Entwicklungs-Dateien (JavaScript, Hot Reload) nur
  // an localhost aus. Damit die Seite auch auf dem Handy im Heimnetz läuft
  // (z. B. http://192.168.178.24:3000), diese Adressen erlauben. Gilt nur für
  // `pnpm dev`, nicht für den Produktions-Build.
  // Doku: node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/allowedDevOrigins.md
  allowedDevOrigins: ["192.168.*.*"],
};

export default nextConfig;
