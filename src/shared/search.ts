// Suche: Text so vereinfachen, dass gleich gemeinte Wörter zusammenfinden.
// Dieselben Regeln gelten in der Datenbank (berechnete Suchspalten, siehe
// src/server/db/schema/search.ts) – beide Seiten müssen übereinstimmen.

/** Harakat (U+064B–U+065F), hochgestelltes Alif (U+0670) und Tatweel (U+0640). */
export const arabicMarksPattern = "[\\u064B-\\u065F\\u0670\\u0640]";

/** Alif-Formen mit Hamza/Madda/Wasla → einfaches Alif. */
export const alifVariants = "أإآٱ";
export const plainAlif = "اااا";

export const searchMinLength = 2;
export const searchMaxLength = 100;
/** Mehr Wörter werden ignoriert (Schutz vor sehr langen Anfragen). */
const maxTerms = 8;

/**
 * Arabisch ohne Vokalzeichen und mit einheitlichem Alif: „كَتَبَ“ → „كتب“,
 * „أحمد“ → „احمد“. Deutsch bleibt (Groß/klein erledigt die Datenbank).
 */
export function normalizeSearchText(text: string): string {
  const withoutMarks = text
    .normalize("NFC")
    .replace(new RegExp(arabicMarksPattern, "gu"), "");
  let result = "";
  for (const char of withoutMarks) {
    const index = alifVariants.indexOf(char);
    result += index === -1 ? char : plainAlif[index];
  }
  return result;
}

/**
 * Baut aus der Eingabe eine PostgreSQL-Suchanfrage (tsquery): jedes Wort als
 * Präfix („vok“ findet „Vokale“), alle Wörter müssen vorkommen.
 * Nur Buchstaben und Ziffern bleiben übrig – Sonderzeichen der tsquery-Syntax
 * (&, |, !, :, Klammern) können so nie hineingeraten. `null` = nichts zu suchen.
 */
export function buildPrefixQuery(input: string): string | null {
  const terms = normalizeSearchText(input)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((term) => term.length > 0)
    .slice(0, maxTerms);
  if (terms.length === 0) return null;
  return terms.map((term) => `${term}:*`).join(" & ");
}
