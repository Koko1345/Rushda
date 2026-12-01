// Harakat (Vokal- und Lesezeichen) und Hilfen für arabischen Text.
// Harakat sind eigene Unicode-Zeichen, die sich an den vorigen Buchstaben
// "hängen" (combining marks): „بَ“ = „ب“ + Fatha (U+064E).
// Doku: https://www.unicode.org/charts/PDF/U0600.pdf

import { type ArabicLetter, arabicLetters, tatweel } from "./arabic-letters";

export type Haraka = {
  id: string;
  /** Das Zeichen selbst (ohne Buchstaben). */
  mark: string;
  name: string;
  nameAr: string;
  description: string;
};

// prettier-ignore
export const harakat: readonly Haraka[] = [
  { id: "fatha", mark: "َ", name: "Fatha", nameAr: "فَتْحَة", description: "kurzer Strich über dem Buchstaben – kurzes a" },
  { id: "kasra", mark: "ِ", name: "Kasra", nameAr: "كَسْرَة", description: "kurzer Strich unter dem Buchstaben – kurzes i" },
  { id: "damma", mark: "ُ", name: "Damma", nameAr: "ضَمَّة", description: "kleines Wāw über dem Buchstaben – kurzes u" },
  { id: "sukun", mark: "ْ", name: "Sukun", nameAr: "سُكُون", description: "kleiner Kreis – kein Vokal, der Buchstabe wird „ruhend“ gelesen" },
  { id: "shadda", mark: "ّ", name: "Shadda", nameAr: "شَدَّة", description: "Verdopplung – der Buchstabe wird doppelt (gehalten) gesprochen" },
  { id: "tanwin-fath", mark: "ً", name: "Tanwin Fath", nameAr: "تَنْوِين فَتْح", description: "doppelte Fatha – „an“ am Wortende" },
  { id: "tanwin-kasr", mark: "ٍ", name: "Tanwin Kasr", nameAr: "تَنْوِين كَسْر", description: "doppelte Kasra – „in“ am Wortende" },
  { id: "tanwin-damm", mark: "ٌ", name: "Tanwin Damm", nameAr: "تَنْوِين ضَمّ", description: "doppelte Damma – „un“ am Wortende" },
];

// Alle Zeichen, die sich an einen Buchstaben hängen (Harakat, hochgestelltes
// Alif, Koran-Zeichen) – Bereiche U+0610–061A, U+064B–065F, U+0670, U+06D6–06ED.
const combiningMarks = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;

// Unsichtbare Zeichen, die beim Abtippen oder Kopieren mitkommen: Tatweel,
// ZWNJ/ZWJ (U+200C/D), Richtungsmarken (U+200E/F, U+061C, U+202A–202E, U+2066–2069).
const invisibleControls = /[ـ‌‍‎‏؜‪-‮⁦-⁩]/g;

const zwj = "‍";

/**
 * Bringt arabischen Text in eine feste Form (Unicode-Normalisierung NFC).
 * Warum: „بَّ“ kann als ب+Shadda+Fatha ODER ب+Fatha+Shadda getippt sein – sieht
 * gleich aus, sind aber verschiedene Zeichenketten. NFC sortiert die Zeichen in
 * eine feste Reihenfolge, danach sind beide gleich.
 * Doku: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/String/normalize
 */
export function normalizeArabic(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, " ").trim();
}

/**
 * Schlüssel, unter dem eine Aussprache-Aufnahme gefunden wird: normalisiert und
 * ohne unsichtbare Zeichen und Tatweel („بـ“ klingt wie „ب“).
 */
export function pronunciationKey(text: string): string {
  return normalizeArabic(text.replace(invisibleControls, ""));
}

/** Entfernt alle Harakat: „كِتَاب“ → „كتاب“. */
export function stripHarakat(text: string): string {
  return text.replace(combiningMarks, "");
}

/** Die drei Grundsilben eines Buchstabens: „بَ“, „بِ“, „بُ“ (Alif mit Hamza). */
export function basicSyllables(char: string): string[] {
  const [a, i, u] = char === "ا" ? ["أ", "إ", "أ"] : [char, char, char];
  return [a + "َ", i + "ِ", u + "ُ"];
}

/** Umschrift der Grundsilben: „ba“, „bi“, „bu“ (bei Alif: „ʾa“, „ʾi“, „ʾu“). */
export function basicSyllableTransliterations(letter: ArabicLetter): string[] {
  const consonant = letter.id === "alif" ? "ʾ" : letter.transliteration;
  return ["a", "i", "u"].map((vowel) => consonant + vowel);
}

/**
 * Wie `alphabetPronunciationTexts`, mit Umschrift: Buchstabe → Name („Bā“),
 * Grundsilbe → „ba“, „bi“, „bu“ (für die Zuordnung von Dateinamen).
 */
export function alphabetPronunciationEntries(): {
  text: string;
  transliteration: string;
}[] {
  return arabicLetters.flatMap((letter) => {
    const translits = basicSyllableTransliterations(letter);
    return [
      { text: letter.char, transliteration: letter.name },
      ...basicSyllables(letter.char).map((text, index) => ({
        text,
        transliteration: translits[index]!,
      })),
    ];
  });
}

/** Alle Texte, für die es in der Buchstaben-Übersicht eine Aufnahme geben sollte. */
export function alphabetPronunciationTexts(): string[] {
  return arabicLetters.flatMap((letter) => [
    letter.char,
    ...basicSyllables(letter.char),
  ]);
}

// Zeichen, die sich NICHT mit dem folgenden Buchstaben verbinden.
const nonConnecting = new Set([
  ...arabicLetters.filter((l) => !l.connectsToNext).map((l) => l.char),
  ..."أإآٱةءىؤ",
]);

/** Verbindet sich der letzte Buchstabe des Textes mit einem folgenden? */
export function connectsForward(text: string): boolean {
  const withoutMarks = stripHarakat(text.replace(/[‌‍]/g, ""));
  const last = [...withoutMarks].at(-1);
  if (last === undefined) {
    return false;
  }
  if (last === tatweel) {
    return true;
  }
  // Arabische Buchstaben (ohne Ziffern und Satzzeichen).
  return /[ؠ-يٮ-ۓ]/.test(last) && !nonConnecting.has(last);
}

/**
 * Bereitet die Teile (Silben) eines Wortes so vor, dass die Buchstaben verbunden
 * bleiben, auch wenn jeder Teil in einem eigenen <span> steht (z. B. farbig
 * hervorgehoben). Manche Browser (v. a. Safari) zerreißen sonst die Verbindung
 * an der Grenze. Lösung: unsichtbarer Verbinder ZWJ (U+200D) auf beiden Seiten
 * der Grenze – aber nur, wenn sich der Buchstabe davor überhaupt verbindet.
 */
const baseOf = (cluster: string) => stripHarakat(cluster.replace(/[‌‍]/g, ""));

/**
 * Zerlegt ein Wort in Buchstaben samt ihrer Zeichen (Harakat, Schadda …):
 * „كِتَابٌ“ → ["كِ", "تَ", "ا", "بٌ"]. Grundlage zum Einfärben und Markieren.
 * Zwei Ausnahmen bleiben EIN Block, weil sie als Ligatur gezeichnet werden und
 * zerbrechen, wenn man sie in getrennte <span>s legt (im Browser getestet):
 * Lām-Alif („لَا“) und das Wort „Allāh“ (ا/ٱ + ل + ل + ه).
 * Tatweel und unsichtbare Zeichen hängen am Buchstaben davor.
 */
export function letterClusters(text: string): string[] {
  const raw: string[] = [];
  for (const char of text) {
    const attaches =
      stripHarakat(char) === "" || char === tatweel || /[‌‍]/.test(char);
    const last = raw.length - 1;
    if (attaches && last >= 0) {
      raw[last] += char;
    } else {
      raw.push(char);
    }
  }
  const clusters: string[] = [];
  for (let index = 0; index < raw.length; index++) {
    const bases = raw.slice(index, index + 4).map(baseOf);
    if (
      "اٱ".includes(bases[0] ?? "-") &&
      bases[1] === "ل" &&
      bases[2] === "ل" &&
      bases[3] === "ه"
    ) {
      clusters.push(raw.slice(index, index + 4).join(""));
      index += 3;
    } else if (bases[0] === "ل" && "اأإآٱ".includes(bases[1] ?? "-")) {
      clusters.push(raw[index]! + raw[index + 1]!);
      index += 1;
    } else {
      clusters.push(raw[index]!);
    }
  }
  return clusters;
}

export type Vowel = "a" | "i" | "u";

/**
 * Der Vokal eines Buchstaben-Blocks – für die Farben „rot = a, grün = i,
 * blau = u“ wie im Lese-Heft. Tanwīn zählt wie sein Vokal (ً = a, ٍ = i,
 * ٌ = u). Ohne Vokal (Sukūn, Langvokal-Buchstabe): null. Bei Blöcken mit
 * mehreren Vokalen („Allāh“) zählt der letzte.
 */
export function vowelOf(cluster: string): Vowel | null {
  let vowel: Vowel | null = null;
  for (const char of cluster) {
    if (char === "َ" || char === "ً") vowel = "a";
    else if (char === "ِ" || char === "ٍ") vowel = "i";
    else if (char === "ُ" || char === "ٌ") vowel = "u";
  }
  return vowel;
}

export function joinableParts(parts: readonly string[]): string[] {
  return parts.map((part, index) => {
    // Ein Leerzeichen bleibt, wie es ist (Wortgrenze, nichts zu verbinden).
    if (part.trim() === "") {
      return part;
    }
    const previous = parts[index - 1];
    const joinsBefore = previous !== undefined && connectsForward(previous);
    // Vor einem Leerzeichen (Wortgrenze) nie verbinden – sonst stünde der
    // letzte Buchstabe des Wortes in seiner Verbindungsform.
    const next = parts[index + 1];
    const joinsAfter =
      next !== undefined && !/^\s/.test(next) && connectsForward(part);
    return (joinsBefore ? zwj : "") + part + (joinsAfter ? zwj : "");
  });
}
