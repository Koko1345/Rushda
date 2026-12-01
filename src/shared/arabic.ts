// Erkennung arabischer Schrift in gemischtem deutsch-arabischem Text.
// CLAUDE.md: Jeder arabische Text bekommt lang="ar" und dir="rtl" – auch einzelne
// Wörter. Diese Funktionen finden die arabischen Stellen dafür automatisch.

// Unicode-Blöcke: Arabic, Arabic Supplement, Arabic Extended-A,
// Arabic Presentation Forms-A und -B (enthalten auch Harakat, ﷺ, arabische Ziffern).
const arabicChars =
  "\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF";

// Ein arabisches "Stück": arabische Zeichen, auch mehrere Wörter, die nur durch
// Leerzeichen oder arabische Satzzeichen getrennt sind (z. B. "بِسْمِ اللَّهِ").
const arabicRun = new RegExp(
  `[${arabicChars}]+(?:[\\s\\u060C\\u061B\\u061F]+[${arabicChars}]+)*`,
  "g",
);

const containsArabicPattern = new RegExp(`[${arabicChars}]`);

export function containsArabic(text: string): boolean {
  return containsArabicPattern.test(text);
}

export type TextPart = { text: string; arabic: boolean };

/** Zerlegt Text in deutsche und arabische Teile, z. B. "Buch: كتاب." → 3 Teile. */
export function splitArabic(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(arabicRun)) {
    const start = match.index;
    if (start > last) {
      parts.push({ text: text.slice(last, start), arabic: false });
    }
    parts.push({ text: match[0], arabic: true });
    last = start + match[0].length;
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last), arabic: false });
  }
  return parts;
}
