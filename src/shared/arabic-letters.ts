// Die 28 Buchstaben des arabischen Alphabets (Reihenfolge: hijāʾī) mit ihren
// Formen. Feste Daten im Code – das Alphabet ändert sich nicht.
// Namen, Umschrift und Aussprache-Hinweise sind BEISPIELINHALTE und müssen vor
// einer Veröffentlichung von einem qualifizierten Lehrer geprüft werden.
//
// Formen: Arabische Buchstaben ändern ihre Gestalt je nach Stellung im Wort.
// Damit man eine Form einzeln zeigen kann, hängen wir das Dehnungszeichen
// Tatweel „ـ“ (U+0640) an: „بـ“ = Anfang, „ـبـ“ = Mitte, „ـب“ = Ende. Die Schrift
// wählt dann von selbst die richtige Gestalt.
// Sechs Buchstaben (ا د ذ ر ز و) verbinden sich nie mit dem FOLGENDEN
// Buchstaben – sie haben deshalb nur zwei verschiedene Formen.

export const tatweel = "ـ";

/** In diesem Bereich wird zusätzlich die Buchstaben-Übersicht verlinkt. */
export const alphabetSectionSlug = "arabisch-lesen";

export type ArabicLetter = {
  /** Kennung für URLs und Tests (ASCII). */
  id: string;
  /** Der Buchstabe in seiner Grundform. */
  char: string;
  /** Deutscher Name mit Umschrift, z. B. „Bā“. */
  name: string;
  /** Arabischer Name, z. B. „باء“. */
  nameAr: string;
  /** Umschrift des Lautes, z. B. „b“. */
  transliteration: string;
  /** Kurzer Hinweis zur Aussprache. */
  hint: string;
  /** Verbindet sich mit dem folgenden Buchstaben (links davon)? */
  connectsToNext: boolean;
};

// prettier-ignore
export const arabicLetters: readonly ArabicLetter[] = [
  { id: "alif", char: "ا", name: "Alif", nameAr: "ألف", transliteration: "ā", hint: "Träger für die Hamza oder langes ā – selbst kein Konsonant", connectsToNext: false },
  { id: "ba", char: "ب", name: "Bā", nameAr: "باء", transliteration: "b", hint: "b wie in „Ball“", connectsToNext: true },
  { id: "ta", char: "ت", name: "Tā", nameAr: "تاء", transliteration: "t", hint: "t wie in „Tal“", connectsToNext: true },
  { id: "tha", char: "ث", name: "Thā", nameAr: "ثاء", transliteration: "th", hint: "stimmloses th wie im englischen „think“", connectsToNext: true },
  { id: "jim", char: "ج", name: "Dschīm", nameAr: "جيم", transliteration: "dsch", hint: "dsch wie in „Dschungel“", connectsToNext: true },
  { id: "hha", char: "ح", name: "Ḥā", nameAr: "حاء", transliteration: "ḥ", hint: "kräftiges, gehauchtes h aus der Rachenmitte", connectsToNext: true },
  { id: "kha", char: "خ", name: "Chā", nameAr: "خاء", transliteration: "ch", hint: "ch wie in „Bach“", connectsToNext: true },
  { id: "dal", char: "د", name: "Dāl", nameAr: "دال", transliteration: "d", hint: "d wie in „Dach“", connectsToNext: false },
  { id: "dhal", char: "ذ", name: "Dhāl", nameAr: "ذال", transliteration: "dh", hint: "stimmhaftes th wie im englischen „this“", connectsToNext: false },
  { id: "ra", char: "ر", name: "Rā", nameAr: "راء", transliteration: "r", hint: "gerolltes Zungenspitzen-r", connectsToNext: false },
  { id: "zay", char: "ز", name: "Zāy", nameAr: "زاي", transliteration: "z", hint: "stimmhaftes s wie in „Sonne“", connectsToNext: false },
  { id: "sin", char: "س", name: "Sīn", nameAr: "سين", transliteration: "s", hint: "stimmloses s wie in „Haus“", connectsToNext: true },
  { id: "shin", char: "ش", name: "Schīn", nameAr: "شين", transliteration: "sch", hint: "sch wie in „Schule“", connectsToNext: true },
  { id: "sad", char: "ص", name: "Ṣād", nameAr: "صاد", transliteration: "ṣ", hint: "dumpfes, „schweres“ s", connectsToNext: true },
  { id: "dad", char: "ض", name: "Ḍād", nameAr: "ضاد", transliteration: "ḍ", hint: "dumpfes, „schweres“ d", connectsToNext: true },
  { id: "tta", char: "ط", name: "Ṭā", nameAr: "طاء", transliteration: "ṭ", hint: "dumpfes, „schweres“ t", connectsToNext: true },
  { id: "zza", char: "ظ", name: "Ẓā", nameAr: "ظاء", transliteration: "ẓ", hint: "dumpfes, „schweres“ stimmhaftes th", connectsToNext: true },
  { id: "ain", char: "ع", name: "ʿAin", nameAr: "عين", transliteration: "ʿ", hint: "gepresster Laut aus der Kehle – im Deutschen ohne Entsprechung", connectsToNext: true },
  { id: "ghain", char: "غ", name: "Ghain", nameAr: "غين", transliteration: "gh", hint: "geriebenes Zäpfchen-r wie in „Rabe“", connectsToNext: true },
  { id: "fa", char: "ف", name: "Fā", nameAr: "فاء", transliteration: "f", hint: "f wie in „Fisch“", connectsToNext: true },
  { id: "qaf", char: "ق", name: "Qāf", nameAr: "قاف", transliteration: "q", hint: "k ganz hinten am Gaumen (beim Zäpfchen)", connectsToNext: true },
  { id: "kaf", char: "ك", name: "Kāf", nameAr: "كاف", transliteration: "k", hint: "k wie in „Kind“", connectsToNext: true },
  { id: "lam", char: "ل", name: "Lām", nameAr: "لام", transliteration: "l", hint: "l wie in „Licht“", connectsToNext: true },
  { id: "mim", char: "م", name: "Mīm", nameAr: "ميم", transliteration: "m", hint: "m wie in „Mond“", connectsToNext: true },
  { id: "nun", char: "ن", name: "Nūn", nameAr: "نون", transliteration: "n", hint: "n wie in „Nase“", connectsToNext: true },
  { id: "ha", char: "ه", name: "Hā", nameAr: "هاء", transliteration: "h", hint: "h wie in „Haus“ – auch am Wortende hörbar", connectsToNext: true },
  { id: "waw", char: "و", name: "Wāw", nameAr: "واو", transliteration: "w", hint: "w wie im englischen „water“; auch langes ū", connectsToNext: false },
  { id: "ya", char: "ي", name: "Yā", nameAr: "ياء", transliteration: "y", hint: "j wie in „Jahr“; auch langes ī", connectsToNext: true },
];

export const letterIds = arabicLetters.map((letter) => letter.id);

/**
 * Die sieben „stark betonten“ (schweren) Buchstaben – Merkspruch خُصَّ ضَغْطٍ قِظْ:
 * خ ص ض غ ط ق ظ. Sie werden mit angehobener Zungenwurzel gesprochen und
 * färben die Vokale dunkel (im Lese-Heft farbig gedruckt). Fachbegriff:
 * Ḥurūf al-istiʿlāʾ.
 */
export const heavyLetterIds: ReadonlySet<string> = new Set([
  "kha",
  "sad",
  "dad",
  "tta",
  "zza",
  "ghain",
  "qaf",
]);

export function isHeavyLetter(letter: Pick<ArabicLetter, "id">): boolean {
  return heavyLetterIds.has(letter.id);
}

export const heavyLetterLabel = "stark betont";
export const heavyLetterHint =
  "wird mit angehobener Zungenwurzel gesprochen – klingt dunkel und voll";

const lettersById = new Map(arabicLetters.map((letter) => [letter.id, letter]));

export function letterById(id: string): ArabicLetter | undefined {
  return lettersById.get(id);
}

export const letterPositions = [
  "isolated",
  "initial",
  "medial",
  "final",
] as const;
export type LetterPosition = (typeof letterPositions)[number];

export const positionLabels: Record<LetterPosition, string> = {
  isolated: "allein",
  initial: "am Anfang",
  medial: "in der Mitte",
  final: "am Ende",
};

/**
 * Die vier Formen eines Buchstabens. Nicht verbindende Buchstaben sehen am
 * Anfang aus wie allein und in der Mitte wie am Ende.
 */
export function letterForms(
  letter: ArabicLetter,
): Record<LetterPosition, string> {
  const { char } = letter;
  return letter.connectsToNext
    ? {
        isolated: char,
        initial: char + tatweel,
        medial: tatweel + char + tatweel,
        final: tatweel + char,
      }
    : {
        isolated: char,
        initial: char,
        medial: tatweel + char,
        final: tatweel + char,
      };
}
