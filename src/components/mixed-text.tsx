import { splitArabic } from "@/shared/arabic";

// Größenstufen für Lernansichten (Buchstabenkarten, Übungen). Wichtig: Tailwinds
// `text-5xl` usw. setzen auch eine enge Zeilenhöhe (1) – dann stoßen Harakat
// oben und unten an. Deshalb bringt jede Stufe ihre eigene Zeilenhöhe mit.
export const arabicSizes = {
  /** Im Fließtext: 1,4-fach (aus der CSS-Klasse `.arabic`). */
  inline: "",
  lg: "text-3xl leading-[1.9]",
  xl: "text-5xl leading-[1.8]",
  /** Einzelne Buchstaben auf Lernkarten. */
  display: "text-7xl leading-[1.7]",
} as const;

export type ArabicSize = keyof typeof arabicSizes;

/** Arabischer Text mit lang="ar" dir="rtl" und passender Größe (CLAUDE.md). */
export function ArabicText({
  children,
  size = "inline",
  className = "",
}: {
  children: string;
  size?: ArabicSize;
  className?: string;
}) {
  const classes = ["arabic", arabicSizes[size], className]
    .filter(Boolean)
    .join(" ");
  return (
    <span lang="ar" dir="rtl" className={classes}>
      {children}
    </span>
  );
}

/**
 * Für Texte, die Arabisch enthalten können (Titel, Beschreibungen): arabische
 * Stellen werden automatisch als <ArabicText> markiert.
 */
export function MixedText({ text }: { text: string }) {
  return (
    <>
      {splitArabic(text).map((part, index) =>
        part.arabic ? (
          <ArabicText key={index}>{part.text}</ArabicText>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
