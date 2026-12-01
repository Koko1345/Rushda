import {
  markDots,
  markLetters,
  markViewBox,
  wordmarkPath,
  wordmarkViewBox,
} from "@/components/ui/logo-paths";

/**
 * Das Rushda-Zeichen (Kalligrafie) als SVG. Farben aus den Design-Tokens:
 * Buchstaben in `ink`, Rautenpunkte in `brand` – so passt es zu jedem
 * Farbschema (Sand: dunkel + Smaragd, Nacht: weiß + Türkis …).
 * Größe über die Höhe (`className`, z. B. `h-10`); die Breite folgt.
 */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox={markViewBox}
      aria-hidden="true"
      focusable="false"
      className={`w-auto shrink-0 ${className}`}
    >
      <path className="fill-ink" fillRule="evenodd" d={markLetters} />
      <path className="fill-brand" d={markDots} />
    </svg>
  );
}

/** Schriftzug „Rushda“ (Literata als Pfade – sieht in jedem Schema gleich aus). */
export function LogoWordmark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox={wordmarkViewBox}
      aria-hidden="true"
      focusable="false"
      className={`w-auto shrink-0 fill-ink ${className}`}
    >
      <path d={wordmarkPath} />
    </svg>
  );
}

const sizes = {
  // Kopfzeile: Schriftzug etwas größer als im Logo-Paket, sonst zu klein zum Lesen.
  header: { mark: "h-10", word: "h-[1.05rem]", gap: "gap-2.5" },
  // Startseite: Verhältnis wie im Logo-Paket (Schriftzug ≈ ¼ der Zeichenhöhe).
  hero: {
    mark: "h-28 sm:h-36",
    word: "h-8 sm:h-10",
    gap: "gap-5 sm:gap-6",
  },
} as const;

/**
 * Logo quer: Zeichen links, Schriftzug rechts. Für Screenreader steht der Name
 * als Text daneben (die Grafiken selbst sind ausgeblendet).
 */
export function Logo({
  size = "header",
  className = "",
}: {
  size?: keyof typeof sizes;
  className?: string;
}) {
  const s = sizes[size];
  if (size === "hero") {
    // Startseite (Wunsch des Nutzers, 01.12.2026): senkrechte Trennlinie
    // zwischen Zeichen und Name; der Name als echter Text in der Schrift des
    // normalen Textes (erbt sie vom <body> – Geist bzw. Inter je nach Schema).
    return (
      <span className={`inline-flex items-center ${s.gap} ${className}`}>
        <LogoMark className={s.mark} />
        <span aria-hidden="true" className="h-16 w-px bg-line-strong sm:h-24" />
        <span className="text-4xl font-semibold tracking-tight text-ink sm:text-6xl">
          Rushda
        </span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center ${s.gap} ${className}`}>
      <LogoMark className={s.mark} />
      <LogoWordmark className={s.word} />
      <span className="sr-only">Rushda</span>
    </span>
  );
}
