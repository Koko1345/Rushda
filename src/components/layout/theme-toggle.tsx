"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/ui/icon";

// Hell / Dunkel / Automatisch (System). Die Wahl steht im Browser
// (localStorage) und als `data-theme` am <html>-Element; ein kleines Skript im
// Layout setzt sie schon VOR dem ersten Zeichnen – sonst blitzt die Seite kurz
// hell auf. Ohne Wahl gilt die Systemeinstellung (CSS in globals.css).

type Theme = "system" | "light" | "dark";

const order: Theme[] = ["system", "light", "dark"];
const labels: Record<Theme, string> = {
  system: "Automatisch",
  light: "Hell",
  dark: "Dunkel",
};
const icons: Record<Theme, IconName> = {
  system: "monitor",
  light: "sun",
  dark: "moon",
};

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem("theme");
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

// Mini-"Store": Wer sich anmeldet, wird bei jeder Änderung benachrichtigt.
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  // Auch Änderungen aus anderen Tabs übernehmen.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function applyTheme(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem("theme");
    else localStorage.setItem("theme", theme);
  } catch {
    // Speicher gesperrt (z. B. privates Fenster) – dann nur für diese Seite.
  }
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  listeners.forEach((listener) => listener());
}

export function ThemeToggle() {
  // useSyncExternalStore liest die gespeicherte Wahl. Auf dem Server (und beim
  // ersten Abgleich im Browser) gilt "system" – so passt das HTML zusammen.
  // Doku: https://react.dev/reference/react/useSyncExternalStore
  const theme = useSyncExternalStore<Theme>(
    subscribe,
    readTheme,
    () => "system",
  );

  const next = order[(order.indexOf(theme) + 1) % order.length]!;
  return (
    <button
      type="button"
      onClick={() => applyTheme(next)}
      aria-label={`Darstellung: ${labels[theme]} (wechseln zu ${labels[next]})`}
      title={`Darstellung: ${labels[theme]}`}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
    >
      <Icon name={icons[theme]} />
    </button>
  );
}

// Farbschema "Sand" (Standard), "Nacht" oder die Designs A–D und 4–7 (alle
// zum Ausprobieren) – gespeichert wie hell/dunkel, am <html>-Element
// als `data-palette` (Werte in globals.css).

const palettes = [
  "sand",
  "nacht",
  "dunkelgruen",
  "petrol-mint",
  "perlgrau",
  "anthrazit",
  "ah",
  "ah2",
  "ah3",
  "ah4",
  "ah5",
  "vier",
  "vier-hell",
  "fuenf",
  "fuenf-hell",
  "sechs",
  "sechs-dunkel",
  "sieben",
  "sieben-dunkel",
] as const;
type Palette = (typeof palettes)[number];

const paletteLabels: Record<Palette, string> = {
  sand: "Sand",
  nacht: "Nacht",
  dunkelgruen: "Design A (Original Dunkelgrün)",
  "petrol-mint": "Design B (Petrol & Mint)",
  perlgrau: "Design C (Perlgrau & Grün)",
  anthrazit: "Design D (Anthrazit & Smaragd)",
  ah: "Design AH1 (Creme, Gold – Karten wie der Buchumschlag)",
  ah2: "Design AH2 (Karten mit Zierbordüre)",
  ah3: "Design AH3 (Karten wie Pergament)",
  ah4: "Design AH4 (Karten mit Goldrahmen)",
  ah5: "Design AH5 (Karten mit blauem Buchrücken)",
  vier: "Design 4 (Grün und Gold)",
  "vier-hell": "Design 4 hell (Beige und Grün)",
  fuenf: "Design 5 (Türkis)",
  "fuenf-hell": "Design 5 hell (Hell-Türkis)",
  sechs: "Design 6 (Schwarz-Weiß)",
  "sechs-dunkel": "Design 6 dunkel (Schwarz)",
  sieben: "Design 7 (Schwarz-Weiß mit Smaragd und Gold)",
  "sieben-dunkel": "Design 7 dunkel (Schwarz mit Smaragd und Gold)",
};

function readPalette(): Palette {
  try {
    const stored = localStorage.getItem("palette");
    return palettes.find((palette) => palette === stored) ?? "sand";
  } catch {
    return "sand";
  }
}

function applyPalette(palette: Palette) {
  try {
    if (palette === "sand") localStorage.removeItem("palette");
    else localStorage.setItem("palette", palette);
  } catch {
    // Speicher gesperrt – dann nur für diese Seite.
  }
  if (palette === "sand") delete document.documentElement.dataset.palette;
  else document.documentElement.dataset.palette = palette;
  listeners.forEach((listener) => listener());
}

export function PaletteToggle() {
  const palette = useSyncExternalStore<Palette>(
    subscribe,
    readPalette,
    () => "sand",
  );
  // Dieser Knopf: Sand ↔ Nacht (aus einem anderen Design zurück zu Sand).
  const next: Palette = palette === "sand" ? "nacht" : "sand";
  return (
    <button
      type="button"
      onClick={() => applyPalette(next)}
      aria-label={`Farbschema: ${paletteLabels[palette]} (wechseln zu ${paletteLabels[next]})`}
      title={`Farbschema: ${paletteLabels[palette]}`}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
    >
      <Icon name="palette" />
    </button>
  );
}

// A–D: die vier Farbkonzepte aus der Vorlagen-Datei – je nur eine Fassung,
// also 1. Klick = an, 2. Klick = zurück zu Sand (light = dark).
const numberedDesigns = [
  { dark: "dunkelgruen", light: "dunkelgruen", number: "A" },
  { dark: "petrol-mint", light: "petrol-mint", number: "B" },
  { dark: "perlgrau", light: "perlgrau", number: "C" },
  { dark: "anthrazit", light: "anthrazit", number: "D" },
  // AH1–AH5: Creme/Gold/Buchumschlag aus einer Bildvorlage, je eine Fassung;
  // gleiche Farben, verschiedene Karten (AH1 = früher „AH“).
  { dark: "ah", light: "ah", number: "AH1" },
  { dark: "ah2", light: "ah2", number: "AH2" },
  { dark: "ah3", light: "ah3", number: "AH3" },
  { dark: "ah4", light: "ah4", number: "AH4" },
  { dark: "ah5", light: "ah5", number: "AH5" },
  { dark: "vier", light: "vier-hell", number: "4" },
  { dark: "fuenf", light: "fuenf-hell", number: "5" },
  // Ausnahme: Bei 6 ist der erste Klick die helle Fassung (weißlicher
  // Hintergrund, schwarze Kopf-/Fußzeile – so gewünscht), der zweite dunkel.
  { dark: "sechs", light: "sechs-dunkel", number: "6" },
  // Wie 6, dazu zwei Akzentfarben (Smaragd, Gold) – ebenfalls zuerst hell.
  { dark: "sieben", light: "sieben-dunkel", number: "7" },
] as const;

type NumberedDesign = (typeof numberedDesigns)[number];

/** Dunkel → hell (umgekehrt) → Sand; Designs mit einer Fassung: an → Sand. */
function nextDesign(palette: Palette, design: NumberedDesign): Palette {
  if (palette === design.dark && design.light !== design.dark)
    return design.light;
  if (palette === design.light) return "sand";
  return design.dark;
}

/** Das Schema, das gerade wirklich am <html>-Element steht. */
function livePalette(): Palette {
  const value = document.documentElement.dataset.palette;
  return palettes.find((palette) => palette === value) ?? "sand";
}

/**
 * Knöpfe „A B C D AH1–AH5 4 5 6 7“ für die Test-Designs. A–D und AH: an/aus. 4–7: 1. Klick =
 * erste Fassung, 2. Klick = umgekehrt, 3. Klick = zurück zu Sand.
 */
export function DesignToggles() {
  const palette = useSyncExternalStore<Palette>(
    subscribe,
    readPalette,
    () => "sand",
  );
  return (
    <div role="group" aria-label="Test-Designs" className="flex items-center">
      {numberedDesigns.map((design) => {
        const current =
          palette === design.dark || palette === design.light ? palette : null;
        const next = nextDesign(palette, design);
        return (
          <button
            key={design.number}
            type="button"
            // Beim Klick den AKTUELLEN Stand vom <html>-Element lesen, nicht
            // `next` vom letzten Zeichnen: Bei schnellem Doppelklick kommt der
            // zweite Klick, bevor React neu gezeichnet hat – sonst bliebe man
            // beim dunklen Design hängen.
            onClick={() => applyPalette(nextDesign(livePalette(), design))}
            aria-label={`Design ${design.number}: ${current ? paletteLabels[current] : "aus"} (wechseln zu ${paletteLabels[next]})`}
            title={`Design ${design.number}: ${current ? paletteLabels[current] : "aus"}`}
            aria-pressed={current !== null}
            className={`inline-flex h-10 min-w-6 items-center justify-center rounded-lg px-0.5 text-sm font-semibold tabular-nums transition hover:bg-surface-muted hover:text-ink sm:min-w-8 ${
              current
                ? "text-brand underline underline-offset-4"
                : "text-ink-muted"
            }`}
          >
            {design.number}
          </button>
        );
      })}
    </div>
  );
}

/** Wird im <head> ausgeführt, bevor die Seite gezeichnet wird. */
export const themeInitScript = `(function(){try{var d=document.documentElement,t=localStorage.getItem("theme");if(t==="light"||t==="dark")d.dataset.theme=t;var p=localStorage.getItem("palette");if(/^(nacht|dunkelgruen|petrol-mint|perlgrau|anthrazit|ah[2-5]?|(vier|fuenf)(-hell)?|(sechs|sieben)(-dunkel)?)$/.test(p))d.dataset.palette=p}catch(e){}})()`;

const noSubscription = () => () => {};

/**
 * Setzt die Wahl VOR dem ersten Zeichnen. Normalfall: ein echtes <script> im
 * Server-HTML. Manche Seiten (z. B. 404) baut React aber erst im Browser – ein
 * dort erzeugtes <script> führt React nie aus (und warnt nur). Dann übernimmt
 * useLayoutEffect: läuft nach dem Einfügen ins DOM, aber vor dem Zeichnen.
 * `next/script` mit "beforeInteractive" hilft nicht – im App Router läuft ein
 * Inline-Skript damit erst nach Next.js (zu spät, die Seite blitzt hell auf).
 */
export function ThemeInitScript() {
  // true auf dem Server und beim Hydrieren, false bei reinem Browser-Rendering.
  const fromServer = useSyncExternalStore(
    noSubscription,
    () => false,
    () => true,
  );
  useLayoutEffect(() => {
    if (!fromServer) {
      applyTheme(readTheme());
      applyPalette(readPalette());
    }
  }, [fromServer]);
  if (!fromServer) return null;
  return <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />;
}
