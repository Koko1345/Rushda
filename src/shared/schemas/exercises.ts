import { z } from "zod";
import { containsArabic } from "@/shared/arabic";
import { letterIds } from "@/shared/arabic-letters";
import { letterClusters, pronunciationKey } from "@/shared/harakat";
import { audioMapSchema } from "@/shared/schemas/pronunciations";

// Übungen im Bereich "Arabisch lesen". Jede Übung gehört zu einer Lektion, hat
// einen Typ und ihre Inhalte als JSON (Spalte `data`, Typ jsonb).
// Welche Form `data` hat, hängt vom Typ ab – das beschreibt eine
// "discriminated union": zod schaut zuerst auf `type` und prüft `data` dann mit
// dem passenden Schema. Geprüft wird beim Speichern UND beim Lesen.
// Doku: https://zod.dev/api#discriminated-unions

export const exerciseTypes = [
  "LETTER_RECOGNITION",
  "HARAKAT_READING",
  "SYLLABLE_READING",
  "TEXT_READING",
  "READING_GRID",
] as const;
export type ExerciseType = (typeof exerciseTypes)[number];

export const exerciseTypeLabels: Record<ExerciseType, string> = {
  LETTER_RECOGNITION: "Buchstaben erkennen",
  HARAKAT_READING: "Harakat lesen",
  SYLLABLE_READING: "Wort Silbe für Silbe",
  TEXT_READING: "Sätze und Verse lesen",
  READING_GRID: "Lesetafel",
};

export const exerciseTypeDescriptions: Record<ExerciseType, string> = {
  LETTER_RECOGNITION:
    "„Welcher Buchstabe ist das?“ – aus einer Auswahl von Buchstaben werden zufällige Fragen erzeugt.",
  HARAKAT_READING:
    "Silben mit Vokalzeichen lesen und die richtige Lesung wählen, danach die Aussprache hören.",
  SYLLABLE_READING:
    "Ein Wort Silbe für Silbe lesen und anhören – am Ende das ganze Wort.",
  TEXT_READING:
    "Ganze Sätze oder Qur’an-Verse lesen: jedes Wort einzeln antippen und anhören, dazu Umschrift und Übersetzung zum Einblenden.",
  READING_GRID:
    "Viele Buchstaben oder Wörter auf Karten laut lesen – der Reihe nach oder gemischt, antippen zum Anhören, am Ende selbst prüfen.",
};

const unique = <T>(values: T[]) => new Set(values).size === values.length;

// Arabischer Text in Übungen: normalisiert (feste Reihenfolge der Harakat, ohne
// unsichtbare Zeichen) – so passt er zur Aussprache-Bibliothek.
const arabicTextSchema = (max: number) =>
  z
    .string("Arabischer Text fehlt.")
    .transform(pronunciationKey)
    .pipe(
      z
        .string()
        .min(1, "Arabischer Text fehlt.")
        .max(max, `Höchstens ${max} Zeichen.`)
        .refine(containsArabic, "Muss arabische Schrift enthalten."),
    );

const transliterationSchema = (max: number) =>
  z
    .string("Umschrift fehlt.")
    .trim()
    .min(1, "Umschrift fehlt.")
    .max(max, `Höchstens ${max} Zeichen.`);

// ── 1. Buchstaben erkennen ───────────────────────────────────────────────

export const letterRecognitionModes = [
  "FORM_TO_NAME",
  "SOUND_TO_LETTER",
  // Abwechselnd sehen und hören (Reihenfolge zufällig, etwa halbe-halbe).
  "MIXED",
] as const;
export type LetterRecognitionMode = (typeof letterRecognitionModes)[number];

export const letterRecognitionModeLabels: Record<
  LetterRecognitionMode,
  string
> = {
  FORM_TO_NAME: "Buchstaben sehen → Namen wählen",
  SOUND_TO_LETTER: "Aussprache hören → Buchstaben wählen",
  MIXED: "Gemischt: mal sehen, mal hören",
};

export const letterRecognitionDataSchema = z
  .object({
    letters: z
      .array(z.enum(letterIds, "Unbekannter Buchstabe."))
      .min(2, "Wähle mindestens zwei Buchstaben.")
      .max(letterIds.length)
      .refine(unique, "Jeder Buchstabe nur einmal."),
    mode: z.enum(letterRecognitionModes, "Bitte wähle eine Art der Frage."),
    /** Auch Anfangs-, Mittel- und Endformen abfragen (nicht nur die Grundform). */
    allForms: z.boolean().default(false),
    questionCount: z
      .number("Anzahl der Fragen fehlt.")
      .int()
      .min(3, "Mindestens 3 Fragen.")
      .max(30, "Höchstens 30 Fragen."),
    /**
     * Gruppen leicht verwechselbarer Buchstaben (z. B. س ص): Die falschen
     * Antworten kommen zuerst aus der Gruppe des gefragten Buchstabens.
     */
    groups: z
      .array(
        z
          .array(z.enum(letterIds, "Unbekannter Buchstabe."))
          .min(2, "Eine Gruppe braucht mindestens zwei Buchstaben."),
      )
      .default([]),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    for (const group of data.groups) {
      for (const id of group) {
        if (!data.letters.includes(id)) {
          ctx.addIssue({
            code: "custom",
            message: "Gruppen dürfen nur gewählte Buchstaben enthalten.",
            path: ["groups"],
          });
          return;
        }
        if (seen.has(id)) {
          ctx.addIssue({
            code: "custom",
            message: "Jeder Buchstabe höchstens in einer Gruppe.",
            path: ["groups"],
          });
          return;
        }
        seen.add(id);
      }
    }
  });

// ── 2. Harakat lesen ─────────────────────────────────────────────────────

export const harakatItemSchema = z.object({
  text: arabicTextSchema(40),
  transliteration: transliterationSchema(40),
});

export const harakatReadingDataSchema = z.object({
  items: z
    .array(harakatItemSchema)
    .min(2, "Mindestens zwei Silben – sonst gibt es nichts zu wählen.")
    .max(50, "Höchstens 50 Silben.")
    .refine(
      (items) => unique(items.map((item) => item.text)),
      "Jede Silbe nur einmal.",
    )
    .refine(
      (items) => unique(items.map((item) => item.transliteration)),
      "Zwei Silben haben dieselbe Umschrift – die Antwort wäre nicht eindeutig.",
    ),
});

// ── 3. Wort Silbe für Silbe ──────────────────────────────────────────────

export const syllableWordSchema = z.object({
  syllables: z
    .array(arabicTextSchema(20))
    .min(1, "Mindestens eine Silbe.")
    .max(12, "Höchstens 12 Silben."),
  transliteration: transliterationSchema(80),
  meaning: z.string().trim().max(120, "Höchstens 120 Zeichen.").default(""),
});

export const syllableReadingDataSchema = z.object({
  words: z
    .array(syllableWordSchema)
    .min(1, "Mindestens ein Wort.")
    .max(30, "Höchstens 30 Wörter."),
});

// ── 4. Sätze und Verse lesen ─────────────────────────────────────────────

/** Höchstlänge einer ganzen Zeile (= Schlüssel in der Aussprache-Bibliothek). */
export const textLineMaxLength = 600;

export const textWordSchema = z.object({
  text: arabicTextSchema(40),
  transliteration: transliterationSchema(60),
  meaning: z.string().trim().max(80, "Höchstens 80 Zeichen.").default(""),
});

export const textLineSchema = z
  .object({
    words: z
      .array(textWordSchema)
      .min(1, "Mindestens ein Wort.")
      .max(40, "Höchstens 40 Wörter pro Zeile."),
    translation: z
      .string()
      .trim()
      .max(400, "Höchstens 400 Zeichen.")
      .default(""),
    /** Versnummer (nur bei Qur'an-Versen). */
    verse: z
      .number()
      .int()
      .min(1, "Versnummer ab 1.")
      .max(286, "Höchstens 286.")
      .nullable()
      .default(null),
  })
  .refine(
    (line) =>
      line.words.map((word) => word.text).join(" ").length <= textLineMaxLength,
    `Die Zeile ist zu lang (höchstens ${textLineMaxLength} Zeichen) – bitte teilen.`,
  );

export const textReadingDataSchema = z.object({
  /** Qur'an-Text: Mushaf-Schrift und Versnummern. */
  quran: z.boolean().default(false),
  /** Quelle, z. B. „Sūrat al-Fātiḥa (1:1–7)“. */
  reference: z.string().trim().max(80, "Höchstens 80 Zeichen.").default(""),
  lines: z
    .array(textLineSchema)
    .min(1, "Mindestens eine Zeile.")
    .max(40, "Höchstens 40 Zeilen."),
});

// ── 5. Lesetafel ─────────────────────────────────────────────────────────

/** Höchstzahl der Karten einer Lesetafel (eine Heftseite hat etwa 32). */
export const readingGridMaxCards = 60;

export const readingCardSchema = z
  .object({
    text: arabicTextSchema(60),
    transliteration: transliterationSchema(80),
    meaning: z.string().trim().max(80, "Höchstens 80 Zeichen.").default(""),
    /**
     * Optional: das Wort in Teilen (meist einzelne Buchstaben), die getrennt
     * gezeigt werden, bevor das zusammengeschriebene Wort erscheint:
     * د ر ج ← درج.
     */
    parts: z
      .array(arabicTextSchema(20))
      .max(12, "Höchstens 12 Teile.")
      .default([]),
    /**
     * Optional: markierte Buchstaben (Merkfarbe), als Nummern der Blöcke aus
     * `letterClusters(text)`, ab 0. Z. B. der Langvokal in „قَالَ“: [1].
     */
    marks: z
      .array(z.number().int().min(0))
      .max(20, "Höchstens 20 Markierungen.")
      .default([])
      .refine(unique, "Jeden Buchstaben nur einmal markieren.")
      .transform((marks) => [...marks].sort((a, b) => a - b)),
  })
  .refine(
    (card) =>
      card.marks.every((mark) => mark < letterClusters(card.text).length),
    {
      message: "Die Markierung passt nicht zum Wort (zu wenige Buchstaben).",
      path: ["marks"],
    },
  )
  .refine((card) => card.parts.length !== 1, {
    message: "Mindestens zwei Teile – oder gar keine.",
    path: ["parts"],
  })
  .refine(
    (card) =>
      card.parts.length === 0 ||
      pronunciationKey(card.parts.join("")) === card.text,
    {
      message: "Die Teile ergeben zusammen nicht das Wort.",
      path: ["parts"],
    },
  );

export const readingGridDataSchema = z
  .object({
    /** Die Tafel beginnt gemischt („in ungeordneter Reihenfolge“). */
    startShuffled: z.boolean().default(false),
    /**
     * Nur der Reihe nach: keine Knöpfe „Der Reihe nach“/„Gemischt“ (z. B. bei
     * Wortlisten, die aufeinander aufbauen). Hat Vorrang vor `startShuffled`.
     */
    fixedOrder: z.boolean().default(false),
    /** Ohne Knopf „Quiz“ (Selbst prüfen) – nur zum Anhören und Lesen. */
    hideQuiz: z.boolean().default(false),
    /** Buchstaben nach ihrem Vokal einfärben: rot = a, grün = i, blau = u. */
    colorVowels: z.boolean().default(false),
    /** Qur'an-Text: Karten in Mushaf-Schrift (Amiri Quran, Klasse `quran`). */
    quran: z.boolean().default(false),
    /**
     * Karten umdrehen: vorne nur der arabische Text (ohne Umschrift, ohne Ton),
     * Antippen dreht die Karte – hinten Umschrift und Abspielknopf.
     */
    flipCards: z.boolean().default(false),
    /**
     * Wörter einzeln: Eine Karte zeigt mehrere Wörter/Silben (mit Leerzeichen
     * getrennt, z. B. „بَ بِ بُ“), jedes mit eigener Aufnahme. Die Umschrift
     * hat dann genauso viele Wörter („ba bi bu“).
     */
    splitWords: z.boolean().default(false),
    cards: z
      .array(readingCardSchema)
      .min(1, "Mindestens eine Karte.")
      .max(readingGridMaxCards, `Höchstens ${readingGridMaxCards} Karten.`)
      .refine(
        (cards) => unique(cards.map((card) => card.text)),
        "Jede Karte nur einmal.",
      ),
  })
  .superRefine((data, ctx) => {
    if (!data.splitWords) return;
    data.cards.forEach((card, index) => {
      if (
        splitText(card.text).length !== splitText(card.transliteration).length
      ) {
        ctx.addIssue({
          code: "custom",
          message:
            "Bei „Wörter einzeln“ braucht die Umschrift genauso viele Wörter wie der arabische Text.",
          path: ["cards", index, "transliteration"],
        });
      }
    });
  });

/** Text an Leerzeichen in Wörter teilen (ohne leere Stücke). */
export const splitText = (text: string) => text.split(/\s+/u).filter(Boolean);

/**
 * Die einzeln abspielbaren Stücke einer Karte: bei „Wörter einzeln“ jedes
 * Wort mit seiner Umschrift, sonst die ganze Karte.
 */
export function readingCardWords(
  card: Pick<ReadingCard, "text" | "transliteration">,
  splitWords: boolean,
): { text: string; transliteration: string }[] {
  if (!splitWords) {
    return [{ text: card.text, transliteration: card.transliteration }];
  }
  const texts = splitText(card.text);
  const transliterations = splitText(card.transliteration);
  return texts.map((text, index) => ({
    text,
    transliteration: transliterations[index] ?? "",
  }));
}

// ── Gemeinsam ────────────────────────────────────────────────────────────

export const exerciseContentSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("LETTER_RECOGNITION"),
    data: letterRecognitionDataSchema,
  }),
  z.object({
    type: z.literal("HARAKAT_READING"),
    data: harakatReadingDataSchema,
  }),
  z.object({
    type: z.literal("SYLLABLE_READING"),
    data: syllableReadingDataSchema,
  }),
  z.object({
    type: z.literal("TEXT_READING"),
    data: textReadingDataSchema,
  }),
  z.object({
    type: z.literal("READING_GRID"),
    data: readingGridDataSchema,
  }),
]);
export type ExerciseContent = z.infer<typeof exerciseContentSchema>;
export type LetterRecognitionData = z.infer<typeof letterRecognitionDataSchema>;
export type HarakatReadingData = z.infer<typeof harakatReadingDataSchema>;
export type SyllableReadingData = z.infer<typeof syllableReadingDataSchema>;
export type SyllableWord = z.infer<typeof syllableWordSchema>;
export type TextReadingData = z.infer<typeof textReadingDataSchema>;
export type TextLine = z.infer<typeof textLineSchema>;
export type ReadingGridData = z.infer<typeof readingGridDataSchema>;
export type ReadingCard = z.infer<typeof readingCardSchema>;

const exerciseTitleSchema = z
  .string("Bitte gib einen Titel ein.")
  .trim()
  .min(1, "Bitte gib einen Titel ein.")
  .max(120, "Der Titel darf höchstens 120 Zeichen lang sein.");

/** Eingabe aus der Verwaltung: Titel + Typ + Daten. */
export const exerciseInputSchema = z.intersection(
  z.object({ title: exerciseTitleSchema }),
  exerciseContentSchema,
);
export type ExerciseInput = z.input<typeof exerciseInputSchema>;

/** Eine Übung, wie Website und App sie bekommen. */
export const viewerExerciseSchema = z.intersection(
  z.object({ id: z.uuid(), title: z.string() }),
  exerciseContentSchema,
);
export type ViewerExercise = z.infer<typeof viewerExerciseSchema>;

/** Übungen einer Lektion samt Aufnahmen für alle darin vorkommenden Texte. */
export const lessonExercisesSchema = z.object({
  exercises: z.array(viewerExerciseSchema),
  audio: audioMapSchema,
});
