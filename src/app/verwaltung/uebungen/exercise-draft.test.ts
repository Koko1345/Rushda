import { describe, expect, it } from "vitest";
import { exerciseInputSchema } from "@/shared/schemas/exercises";
import {
  appendPastedCards,
  draftFromExercise,
  draftToInput,
  emptyCard,
  emptyDraft,
  parseLetterGroups,
} from "./exercise-draft";

describe("Entwurf einer Übung", () => {
  it("lässt leere Zeilen weg und trennt Silben", () => {
    const draft = emptyDraft("SYLLABLE_READING");
    if (draft.type !== "SYLLABLE_READING") throw new Error();
    draft.words[0] = {
      ...draft.words[0]!,
      syllables: "كَ-تَ-بَ",
      transliteration: "kataba",
    };
    draft.words.push({
      key: 99,
      syllables: " ",
      transliteration: "",
      meaning: "",
    });
    const input = draftToInput("Wörter", draft);
    expect(input).toEqual({
      title: "Wörter",
      type: "SYLLABLE_READING",
      data: {
        words: [
          {
            syllables: ["كَ", "تَ", "بَ"],
            transliteration: "kataba",
            meaning: "",
          },
        ],
      },
    });
    expect(exerciseInputSchema.safeParse(input).success).toBe(true);
  });

  it("macht aus der Anzahl eine Zahl", () => {
    const draft = emptyDraft("LETTER_RECOGNITION");
    if (draft.type !== "LETTER_RECOGNITION") throw new Error();
    const input = draftToInput("x", {
      ...draft,
      letters: ["ba", "ta"],
      questionCount: "7",
    });
    expect(
      input.type === "LETTER_RECOGNITION" && input.data.questionCount,
    ).toBe(7);
  });

  it("übersteht den Weg Übung → Entwurf → Eingabe unverändert", () => {
    const exercise = {
      id: "00000000-0000-4000-8000-000000000001",
      title: "Harakat",
      type: "HARAKAT_READING" as const,
      data: {
        items: [
          { text: "بَ", transliteration: "ba" },
          { text: "بِ", transliteration: "bi" },
        ],
      },
    };
    const { id, ...rest } = exercise;
    void id;
    expect(draftToInput("Harakat", draftFromExercise(exercise))).toEqual(rest);
  });
});

describe("Entwurf: Sätze und Verse", () => {
  const verse = {
    id: "00000000-0000-4000-8000-000000000001",
    title: "Basmala",
    type: "TEXT_READING" as const,
    data: {
      quran: true,
      reference: "Sūrat al-Fātiḥa (1:1)",
      lines: [
        {
          words: [
            { text: "بِسْمِ", transliteration: "bismi", meaning: "im Namen" },
            { text: "ٱللَّهِ", transliteration: "llāhi", meaning: "Allahs" },
          ],
          translation: "Im Namen Allahs",
          verse: 1,
        },
      ],
    },
  };

  it("macht aus Zeilen mit Leerzeichen Wörter – und zurück", () => {
    const { id, ...rest } = verse;
    void id;
    const draft = draftFromExercise(verse);
    expect(draft).toMatchObject({
      lines: [
        {
          arabic: "بِسْمِ ٱللَّهِ",
          transliteration: "bismi llāhi",
          meanings: "im Namen | Allahs",
          verse: "1",
        },
      ],
    });
    const input = draftToInput("Basmala", draft);
    expect(input).toEqual(rest);
    expect(exerciseInputSchema.safeParse(input).success).toBe(true);
  });

  it("fehlende Umschrift wird am richtigen Wort gemeldet", () => {
    const draft = emptyDraft("TEXT_READING");
    if (draft.type !== "TEXT_READING") throw new Error();
    draft.lines[0] = {
      ...draft.lines[0]!,
      arabic: "بِسْمِ ٱللَّهِ",
      transliteration: "bismi",
    };
    const result = exerciseInputSchema.safeParse(draftToInput("x", draft));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([
      "data",
      "lines",
      0,
      "words",
      1,
      "transliteration",
    ]);
  });

  it("lässt leere Zeilen weg; leere Versnummer = keine", () => {
    const draft = emptyDraft("TEXT_READING");
    if (draft.type !== "TEXT_READING") throw new Error();
    draft.lines[0] = {
      ...draft.lines[0]!,
      arabic: "السَّلَامُ عَلَيْكُمْ",
      transliteration: "as-salāmu ʿalaikum",
    };
    draft.lines.push({
      ...draft.lines[0]!,
      key: 77,
      arabic: " ",
      transliteration: "",
    });
    const input = draftToInput("Gruß", draft);
    if (input.type !== "TEXT_READING") throw new Error();
    expect(input.data.lines).toHaveLength(1);
    expect(input.data.lines[0]!.verse).toBeNull();
  });
});

describe("Entwurf: Lesetafel", () => {
  it("trennt Teile, lässt leere Karten weg – und kommt unverändert zurück", () => {
    const draft = draftFromExercise({
      id: "00000000-0000-4000-8000-000000000002",
      title: "Tafel",
      type: "READING_GRID",
      data: {
        startShuffled: true,
        fixedOrder: true,
        hideQuiz: false,
        colorVowels: true,
        quran: false,
        flipCards: true,
        splitWords: false,
        cards: [
          {
            text: "دَرَجَ",
            transliteration: "daraja",
            meaning: "",
            parts: ["دَ", "رَ", "جَ"],
            marks: [1],
          },
          {
            text: "بَ",
            transliteration: "ba",
            meaning: "",
            parts: [],
            marks: [],
          },
        ],
      },
    });
    if (draft.type !== "READING_GRID") throw new Error("falscher Typ");
    expect(draft.cards[0]!.parts).toBe("دَ رَ جَ");

    const withEmpty = { ...draft, cards: [...draft.cards, emptyCard()] };
    expect(draftToInput("Tafel", withEmpty)).toEqual({
      title: "Tafel",
      type: "READING_GRID",
      data: {
        startShuffled: true,
        fixedOrder: true,
        hideQuiz: false,
        colorVowels: true,
        quran: false,
        flipCards: true,
        splitWords: false,
        cards: [
          {
            text: "دَرَجَ",
            transliteration: "daraja",
            meaning: "",
            parts: ["دَ", "رَ", "جَ"],
            marks: [1],
          },
          {
            text: "بَ",
            transliteration: "ba",
            meaning: "",
            parts: [],
            marks: [],
          },
        ],
      },
    });
  });

  it("„Mehrere einfügen“ ersetzt die leeren Zeilen und hängt an", () => {
    const draft = emptyDraft("READING_GRID");
    if (draft.type !== "READING_GRID") throw new Error("falscher Typ");
    const cards = appendPastedCards(
      draft.cards,
      "كَتَبَ | kataba\nذَهَبَ | dhahaba | er ging",
    );
    expect(cards.map((c) => [c.text, c.transliteration, c.meaning])).toEqual([
      ["كَتَبَ", "kataba", ""],
      ["ذَهَبَ", "dhahaba", "er ging"],
    ]);
    const more = appendPastedCards(cards, "بَ | ba");
    expect(more).toHaveLength(3);
  });

  it("Markierungen: aus dem Einfügen ab 1 → gespeichert ab 0; zu große fallen weg", () => {
    const draft = emptyDraft("READING_GRID");
    if (draft.type !== "READING_GRID") throw new Error("falscher Typ");
    const cards = appendPastedCards(
      draft.cards,
      "قَالَ | qāla | er sagte | | 2",
    );
    expect(cards[0]!.marks).toEqual([1]);
    // Wort nachträglich gekürzt: Buchstabe 3 gibt es nicht mehr.
    const input = draftToInput("T", {
      ...draft,
      cards: [{ ...cards[0]!, text: "قَا", marks: [1, 2] }],
    });
    if (input.type !== "READING_GRID") throw new Error("falscher Typ");
    expect(input.data.cards[0]!.marks).toEqual([1]);
  });
});

describe("Entwurf: verwechselbare Gruppen", () => {
  it("liest „س ص | ت ط“ und schreibt es genauso zurück", () => {
    expect(parseLetterGroups("س ص | ت ط")).toEqual([
      ["sin", "sad"],
      ["ta", "tta"],
    ]);
    expect(parseLetterGroups("  ")).toEqual([]);
    expect(parseLetterGroups("س x")).toEqual([["sin", "x"]]);
    const draft = draftFromExercise({
      id: "00000000-0000-4000-8000-000000000003",
      title: "Hören",
      type: "LETTER_RECOGNITION",
      data: {
        letters: ["sin", "sad", "ta", "tta"],
        mode: "SOUND_TO_LETTER",
        allForms: false,
        questionCount: 8,
        groups: [
          ["sin", "sad"],
          ["ta", "tta"],
        ],
      },
    });
    if (draft.type !== "LETTER_RECOGNITION") throw new Error("falscher Typ");
    expect(draft.groups).toBe("س ص | ت ط");
    const input = draftToInput("Hören", draft);
    expect(exerciseInputSchema.parse(input)).toMatchObject({
      data: {
        groups: [
          ["sin", "sad"],
          ["ta", "tta"],
        ],
      },
    });
  });
});
