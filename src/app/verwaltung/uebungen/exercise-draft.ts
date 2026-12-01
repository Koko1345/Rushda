import { arabicLetters } from "@/shared/arabic-letters";
// Entwurf einer Übung im Formular – und die Umwandlung in die Eingabe für den
// Server. Im Formular sind manche Werte Text (z. B. Silben „كَ-تَ-بَ“, Anzahl
// „10“); erst beim Absenden wird daraus die Form, die das zod-Schema erwartet.

import { letterClusters } from "@/shared/harakat";
import {
  parseReadingCardLines,
  splitSyllableInput,
} from "@/shared/exercise-logic";
import {
  type ExerciseInput,
  type ExerciseType,
  exerciseTypeLabels,
  type LetterRecognitionMode,
  type ViewerExercise,
} from "@/shared/schemas/exercises";

let nextKey = 1;
/** Eindeutiger Schlüssel für Listenzeilen (React braucht ihn beim Löschen/Einfügen). */
export const rowKey = () => nextKey++;

export type HarakatRow = { key: number; text: string; transliteration: string };
export type WordRow = {
  key: number;
  syllables: string;
  transliteration: string;
  meaning: string;
};

/**
 * Eine Zeile (Satz oder Vers) im Formular: Arabisch und Umschrift jeweils mit
 * Leerzeichen zwischen den Wörtern; Bedeutungen der Wörter mit „|“ getrennt.
 */
export type LineRow = {
  key: number;
  arabic: string;
  transliteration: string;
  meanings: string;
  translation: string;
  verse: string;
};

/** Eine Karte der Lesetafel; Teile mit Leerzeichen getrennt („دَ رَ جَ“). */
export type CardRow = {
  key: number;
  text: string;
  transliteration: string;
  meaning: string;
  parts: string;
  /** Markierte Buchstaben (Nummern aus letterClusters, ab 0). */
  marks: number[];
};

export const emptyCard = (): CardRow => ({
  key: rowKey(),
  text: "",
  transliteration: "",
  meaning: "",
  parts: "",
  marks: [],
});

export const emptyLine = (): LineRow => ({
  key: rowKey(),
  arabic: "",
  transliteration: "",
  meanings: "",
  translation: "",
  verse: "",
});

/** „a b  c“ → ["a", "b", "c"] */
export const splitWords = (value: string) =>
  value.trim() === "" ? [] : value.trim().split(/\s+/);

/** „Name | | Herr“ → ["Name", "", "Herr"] (leere Bedeutungen erlaubt) */
export const splitMeanings = (value: string) =>
  value.trim() === "" ? [] : value.split("|").map((part) => part.trim());

export type Draft =
  | {
      type: "LETTER_RECOGNITION";
      letters: string[];
      mode: LetterRecognitionMode;
      allForms: boolean;
      questionCount: string;
      /** Gruppen als Text: „س ص | ت ط“. */
      groups: string;
    }
  | { type: "HARAKAT_READING"; items: HarakatRow[] }
  | { type: "SYLLABLE_READING"; words: WordRow[] }
  | {
      type: "TEXT_READING";
      quran: boolean;
      reference: string;
      lines: LineRow[];
    }
  | {
      type: "READING_GRID";
      startShuffled: boolean;
      fixedOrder: boolean;
      hideQuiz: boolean;
      colorVowels: boolean;
      quran: boolean;
      flipCards: boolean;
      splitWords: boolean;
      cards: CardRow[];
    };

export function emptyDraft(type: ExerciseType): Draft {
  switch (type) {
    case "LETTER_RECOGNITION":
      return {
        type,
        letters: [],
        mode: "FORM_TO_NAME",
        allForms: false,
        questionCount: "10",
        groups: "",
      };
    case "HARAKAT_READING":
      return {
        type,
        items: [0, 1, 2].map(() => ({
          key: rowKey(),
          text: "",
          transliteration: "",
        })),
      };
    case "SYLLABLE_READING":
      return {
        type,
        words: [
          { key: rowKey(), syllables: "", transliteration: "", meaning: "" },
        ],
      };
    case "TEXT_READING":
      return { type, quran: false, reference: "", lines: [emptyLine()] };
    case "READING_GRID":
      return {
        type,
        startShuffled: false,
        fixedOrder: false,
        hideQuiz: false,
        colorVowels: false,
        quran: false,
        flipCards: false,
        splitWords: false,
        cards: [emptyCard(), emptyCard(), emptyCard()],
      };
  }
}

/**
 * Karten aus „Mehrere einfügen“ an die Liste hängen. Noch ganz leere Zeilen
 * (z. B. die vorbereiteten) werden dabei ersetzt.
 */
export function appendPastedCards(cards: CardRow[], input: string): CardRow[] {
  const pasted = parseReadingCardLines(input).map((card) => ({
    key: rowKey(),
    text: card.text,
    transliteration: card.transliteration,
    meaning: card.meaning,
    parts: card.parts.join(" "),
    marks: card.marks,
  }));
  return [
    ...cards.filter((row) =>
      filled(row.text, row.transliteration, row.meaning, row.parts),
    ),
    ...pasted,
  ];
}

export function draftFromExercise(exercise: ViewerExercise): Draft {
  switch (exercise.type) {
    case "LETTER_RECOGNITION":
      return {
        type: exercise.type,
        letters: [...exercise.data.letters],
        mode: exercise.data.mode,
        allForms: exercise.data.allForms,
        questionCount: String(exercise.data.questionCount),
        groups: exercise.data.groups
          .map((group) =>
            group
              .map((id) => arabicLetters.find((l) => l.id === id)?.char ?? id)
              .join(" "),
          )
          .join(" | "),
      };
    case "HARAKAT_READING":
      return {
        type: exercise.type,
        items: exercise.data.items.map((item) => ({ key: rowKey(), ...item })),
      };
    case "SYLLABLE_READING":
      return {
        type: exercise.type,
        words: exercise.data.words.map((word) => ({
          key: rowKey(),
          syllables: word.syllables.join("-"),
          transliteration: word.transliteration,
          meaning: word.meaning,
        })),
      };
    case "TEXT_READING":
      return {
        type: exercise.type,
        quran: exercise.data.quran,
        reference: exercise.data.reference,
        lines: exercise.data.lines.map((line) => ({
          key: rowKey(),
          arabic: line.words.map((word) => word.text).join(" "),
          transliteration: line.words
            .map((word) => word.transliteration)
            .join(" "),
          meanings: line.words.some((word) => word.meaning)
            ? line.words.map((word) => word.meaning).join(" | ")
            : "",
          translation: line.translation,
          verse: line.verse === null ? "" : String(line.verse),
        })),
      };
    case "READING_GRID":
      return {
        type: exercise.type,
        startShuffled: exercise.data.startShuffled,
        fixedOrder: exercise.data.fixedOrder,
        hideQuiz: exercise.data.hideQuiz,
        colorVowels: exercise.data.colorVowels,
        quran: exercise.data.quran,
        flipCards: exercise.data.flipCards,
        splitWords: exercise.data.splitWords,
        cards: exercise.data.cards.map((card) => ({
          key: rowKey(),
          text: card.text,
          transliteration: card.transliteration,
          meaning: card.meaning,
          parts: card.parts.join(" "),
          marks: [...card.marks],
        })),
      };
  }
}

/** Leere Zeilen (z. B. die vorbereitete dritte Zeile) zählen nicht mit. */
const filled = (...values: string[]) => values.some((v) => v.trim() !== "");

export function draftToInput(title: string, draft: Draft): ExerciseInput {
  switch (draft.type) {
    case "LETTER_RECOGNITION":
      return {
        title,
        type: draft.type,
        data: {
          letters: draft.letters,
          mode: draft.mode,
          allForms: draft.allForms,
          questionCount: Number(draft.questionCount),
          groups: parseLetterGroups(draft.groups),
        },
      };
    case "HARAKAT_READING":
      return {
        title,
        type: draft.type,
        data: {
          items: draft.items
            .filter((row) => filled(row.text, row.transliteration))
            .map(({ text, transliteration }) => ({ text, transliteration })),
        },
      };
    case "SYLLABLE_READING":
      return {
        title,
        type: draft.type,
        data: {
          words: draft.words
            .filter((row) =>
              filled(row.syllables, row.transliteration, row.meaning),
            )
            .map((row) => ({
              syllables: splitSyllableInput(row.syllables),
              transliteration: row.transliteration,
              meaning: row.meaning,
            })),
        },
      };
    case "TEXT_READING":
      return {
        title,
        type: draft.type,
        data: {
          quran: draft.quran,
          reference: draft.reference,
          lines: draft.lines
            .filter((row) =>
              filled(row.arabic, row.transliteration, row.translation),
            )
            .map((row) => {
              const translits = splitWords(row.transliteration);
              const meanings = splitMeanings(row.meanings);
              return {
                // Fehlt zu einem Wort die Umschrift, meldet der Server genau
                // dieses Wort („Zeile 1, Wort 3, Umschrift: …“).
                words: splitWords(row.arabic).map((text, index) => ({
                  text,
                  transliteration: translits[index] ?? "",
                  meaning: meanings[index] ?? "",
                })),
                translation: row.translation,
                verse: row.verse.trim() === "" ? null : Number(row.verse),
              };
            }),
        },
      };
    case "READING_GRID":
      return {
        title,
        type: draft.type,
        data: {
          startShuffled: draft.startShuffled,
          fixedOrder: draft.fixedOrder,
          hideQuiz: draft.hideQuiz,
          colorVowels: draft.colorVowels,
          quran: draft.quran,
          flipCards: draft.flipCards,
          splitWords: draft.splitWords,
          cards: draft.cards
            .filter((row) =>
              filled(row.text, row.transliteration, row.meaning, row.parts),
            )
            .map((row) => ({
              text: row.text,
              transliteration: row.transliteration,
              meaning: row.meaning,
              parts: splitWords(row.parts),
              // Wurde das Wort danach gekürzt, fallen überzählige Markierungen
              // weg (Nummern ab 0 – siehe letterClusters).
              marks: row.marks.filter(
                (mark) =>
                  Number.isNaN(mark) || mark < letterClusters(row.text).length,
              ),
            })),
        },
      };
  }
}

export const defaultTitle = (type: ExerciseType) => exerciseTypeLabels[type];

/**
 * „س ص | ت ط“ → [["sin","sad"],["ta","tta"]]. Unbekannte Zeichen bleiben
 * stehen – dann meldet die Prüfung „Unbekannter Buchstabe“.
 */
export function parseLetterGroups(text: string): string[][] {
  return text
    .split("|")
    .map((part) =>
      part
        .split(/[\s,،]+/)
        .map((token) => token.trim())
        .filter(Boolean)
        .map(
          (token) =>
            arabicLetters.find((l) => l.char === token || l.id === token)?.id ??
            token,
        ),
    )
    .filter((group) => group.length > 0);
}
