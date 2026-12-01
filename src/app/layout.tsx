import type { Metadata, Viewport } from "next";
import {
  Geist,
  Geist_Mono,
  Inter,
  Literata,
  Amiri_Quran,
  Noto_Naskh_Arabic,
} from "next/font/google";
import { ThemeInitScript } from "@/components/layout/theme-toggle";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { env } from "@/server/env";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  // latin-ext: Umschriften wie ḥ, ṣ, ʿ im Fließtext.
  subsets: ["latin", "latin-ext"],
});

// Inter: Schrift des Farbschemas „Nacht“ (nur dort benutzt, nicht vorladen).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Überschriften: Literata – eine warme Buchschrift (Stilrichtung A).
// Wichtig für diese Seite: Sie setzt Umschriften wie ā, ī, ḥ, ṣ, ʿ korrekt
// (Fraunces z. B. verrutscht dabei die Längenstriche – getestet).
// Variable Schrift mit optischer Größe (`opsz`): große Titel wirken feiner.
const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
});

// Arabische Schrift (CLAUDE.md): Noto Naskh Arabic – für Bildschirme gemacht, klare
// Formen und gut getrennte Harakat auch in kleiner Größe. `next/font` lädt sie beim
// Build herunter und liefert sie selbst aus (keine Anfrage an Google im Browser).
// Variable Schrift: alle Stärken 400–700 in einer Datei.
// Doku: https://nextjs.org/docs/app/getting-started/fonts
const notoNaskhArabic = Noto_Naskh_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  // Nur auf Seiten mit Arabisch nötig – nicht auf jeder Seite vorladen.
  preload: false,
});

// Mushaf-Schrift für Qur'an-Verse (nur dort benutzt, nicht vorladen).
const amiriQuran = Amiri_Quran({
  variable: "--font-quran",
  weight: "400",
  subsets: ["arabic"],
  preload: false,
});

export const metadata: Metadata = {
  // Basis für absolute Adressen (Link-Vorschau `opengraph-image.png`).
  metadataBase: new URL(env.BETTER_AUTH_URL),
  title: "Rushda",
  description:
    "Lernplattform für Arabisch, islamisches Wissen (Fiqh, Aqida) und mehr",
};

// Farbe der Browser-Leiste auf dem Handy – passend zum Seitenhintergrund.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6ee" },
    { media: "(prefers-color-scheme: dark)", color: "#15130f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      className={`${geistSans.variable} ${inter.variable} ${geistMono.variable} ${literata.variable} ${notoNaskhArabic.variable} ${amiriQuran.variable} h-full`}
      // Das Skript unten setzt `data-theme`, bevor React übernimmt – das ist
      // gewollt und kein Fehler.
      suppressHydrationWarning
      // Weiches Scrollen nur für Sprungmarken, nicht beim Seitenwechsel
      // (Hinweis von Next.js).
      data-scroll-behavior="smooth"
    >
      <head>
        <ThemeInitScript />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#inhalt"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:shadow-lift"
        >
          Zum Inhalt springen
        </a>
        {/* Blasses Kalligrafie-Muster im Hintergrund – nur im Farbschema „Nacht“. */}
        <div aria-hidden="true" className="watermark" />
        <SiteHeader />
        <main
          id="inhalt"
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:py-12"
        >
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
