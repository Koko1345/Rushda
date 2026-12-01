import {
  joinableParts,
  letterClusters,
  type Vowel,
  vowelOf,
} from "@/shared/harakat";

// Arabisches Wort mit farbigen Buchstaben – wie im Lese-Heft.
// Gefärbt wird immer der GANZE Buchstabe samt Zeichen: Nur das Zeichen (z. B.
// die Fatha) einzufärben, ignorieren Chromium und WebKit – es bleibt in der
// Farbe seines Buchstabens (im Browser getestet). Lām-Alif und „Allāh“ bleiben
// als Block zusammen (`letterClusters`), sonst zerbricht die Ligatur.

/** Feste Klassennamen, damit Tailwind sie im Quelltext findet. */
const vowelClasses: Record<Vowel, string> = {
  a: "text-vowel-a",
  i: "text-vowel-i",
  u: "text-vowel-u",
};

export const vowelLabels: Record<Vowel, string> = {
  a: "rot = a (Fatha)",
  i: "grün = i (Kasra)",
  u: "blau = u (Ḍamma)",
};

/**
 * Ein Wort, dessen Buchstaben nach Vokal eingefärbt (`colorVowels`) und/oder
 * markiert sind (`marks` = Nummern aus `letterClusters`). Markierte Buchstaben
 * sind zusätzlich fett – erkennbar auch ohne Farbe. Ohne beides: einfacher Text.
 */
export function HighlightedArabic({
  text,
  colorVowels = false,
  marks = [],
  className = "",
}: {
  text: string;
  colorVowels?: boolean;
  marks?: readonly number[];
  className?: string;
}) {
  if (!colorVowels && marks.length === 0) {
    return (
      <span lang="ar" dir="rtl" className={className}>
        {text}
      </span>
    );
  }
  const clusters = letterClusters(text);
  const parts = joinableParts(clusters);
  return (
    <span lang="ar" dir="rtl" className={className}>
      {parts.map((part, index) => {
        const marked = marks.includes(index);
        const vowel = colorVowels ? vowelOf(clusters[index]!) : null;
        return (
          <span
            key={index}
            data-mark={marked ? "true" : undefined}
            data-vowel={!marked && vowel ? vowel : undefined}
            className={
              marked
                ? "font-bold text-mark"
                : vowel
                  ? vowelClasses[vowel]
                  : undefined
            }
          >
            {part}
          </span>
        );
      })}
    </span>
  );
}

/** Legende zu „Vokale farbig“ – die Farben stehen auch als Wort da. */
export function VowelLegend() {
  const samples: [Vowel, string][] = [
    ["a", "بَ"],
    ["i", "بِ"],
    ["u", "بُ"],
  ];
  return (
    <p
      aria-label="Farben der Vokale"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted"
    >
      {samples.map(([vowel, sample]) => (
        <span key={vowel} className="flex items-center gap-1.5">
          <span
            lang="ar"
            dir="rtl"
            className={`arabic text-2xl leading-[1.6] ${vowelClasses[vowel]}`}
          >
            {sample}
          </span>
          {vowelLabels[vowel]}
        </span>
      ))}
    </p>
  );
}
