import { describe, expect, it } from "vitest";
import {
  exerciseAudioEntries,
  exerciseAudioTexts,
  parseReadingCardLines,
  readingOrder,
  seededRandom,
} from "@/shared/exercise-logic";
import { cardsFromExercises } from "@/shared/flashcards";
import {
  exerciseContentSchema,
  readingGridDataSchema,
} from "@/shared/schemas/exercises";

const card = (text: string, transliteration: string, extra = {}) => ({
  text,
  transliteration,
  ...extra,
});

describe("Lesetafel: Schema", () => {
  it("nimmt Karten mit Standardwerten an", () => {
    const result = readingGridDataSchema.parse({
      cards: [card("كَتَبَ", "kataba")],
    });
    expect(result).toEqual({
      startShuffled: false,
      fixedOrder: false,
      hideQuiz: false,
      colorVowels: false,
      quran: false,
      flipCards: false,
      splitWords: false,
      cards: [
        {
          text: "كَتَبَ",
          transliteration: "kataba",
          meaning: "",
          parts: [],
          marks: [],
        },
      ],
    });
  });

  it("„Wörter einzeln“: gleich viele Wörter in Text und Umschrift", () => {
    expect(
      readingGridDataSchema.safeParse({
        splitWords: true,
        cards: [card("بَ بِ بُ", "ba bi bu")],
      }).success,
    ).toBe(true);
    expect(
      readingGridDataSchema.safeParse({
        splitWords: true,
        cards: [card("بَ بِ بُ", "ba bi")],
      }).success,
    ).toBe(false);
    // Ohne „Wörter einzeln“ ist die Umschrift frei.
    expect(
      readingGridDataSchema.safeParse({ cards: [card("بَ بِ بُ", "ba-bi-bu")] })
        .success,
    ).toBe(true);
  });

  it("„Wörter einzeln“: jede Silbe ist ein eigener Aussprache-Text", () => {
    const exercise = {
      type: "READING_GRID" as const,
      data: readingGridDataSchema.parse({
        splitWords: true,
        cards: [card("بَ بِ بُ", "ba bi bu")],
      }),
    };
    expect(exerciseAudioTexts(exercise)).toEqual(["بَ", "بِ", "بُ"]);
    expect(exerciseAudioEntries(exercise)).toEqual([
      { text: "بَ", transliteration: "ba" },
      { text: "بِ", transliteration: "bi" },
      { text: "بُ", transliteration: "bu" },
    ]);
  });

  it("verlangt Arabisch und Umschrift", () => {
    expect(
      readingGridDataSchema.safeParse({ cards: [card("kataba", "kataba")] })
        .success,
    ).toBe(false);
    expect(
      readingGridDataSchema.safeParse({ cards: [card("كَتَبَ", " ")] }).success,
    ).toBe(false);
  });

  it("lehnt doppelte Karten ab – auch wenn sie nur anders kodiert sind", () => {
    // Shadda + Fatha in zwei Reihenfolgen: sieht gleich aus, ist gleich.
    const result = readingGridDataSchema.safeParse({
      cards: [card("رَبَّ", "rabba"), card("رَبَّ", "rabba 2")],
    });
    expect(result.success).toBe(false);
  });

  it("lässt höchstens 60 Karten zu, mindestens eine", () => {
    expect(readingGridDataSchema.safeParse({ cards: [] }).success).toBe(false);
    const letters = [..."بتثجحخدذرزسشصضطظعغفقكلمنهوي"];
    const many = Array.from({ length: 61 }, (_, i) =>
      card(`${letters[i % 27]}َ${letters[Math.floor(i / 27)]}َ`, `b${i}`),
    );
    expect(readingGridDataSchema.safeParse({ cards: many }).success).toBe(
      false,
    );
    expect(
      readingGridDataSchema.safeParse({ cards: many.slice(0, 60) }).success,
    ).toBe(true);
  });

  it("Teile müssen zusammen das Wort ergeben", () => {
    const ok = readingGridDataSchema.safeParse({
      cards: [card("دَرَجَ", "daraja", { parts: ["دَ", "رَ", "جَ"] })],
    });
    expect(ok.success).toBe(true);

    const wrong = readingGridDataSchema.safeParse({
      cards: [card("دَرَجَ", "daraja", { parts: ["دَ", "رَ"] })],
    });
    expect(wrong.success).toBe(false);
    expect(wrong.error?.issues[0]?.message).toBe(
      "Die Teile ergeben zusammen nicht das Wort.",
    );
    expect(wrong.error?.issues[0]?.path).toEqual(["cards", 0, "parts"]);

    const single = readingGridDataSchema.safeParse({
      cards: [card("دَرَجَ", "daraja", { parts: ["دَرَجَ"] })],
    });
    expect(single.success).toBe(false);
  });

  it("Markierungen: gültige Buchstaben-Nummern, sortiert, ohne Doppelte", () => {
    const ok = readingGridDataSchema.parse({
      cards: [card("سَلَامًا", "salāman", { marks: [2, 1] })],
    });
    // سَ | لَا (ein Block) | مً | ا → 4 Buchstaben
    expect(ok.cards[0]!.marks).toEqual([1, 2]);

    const tooFar = readingGridDataSchema.safeParse({
      cards: [card("سَلَامًا", "salāman", { marks: [4] })],
    });
    expect(tooFar.success).toBe(false);
    expect(tooFar.error?.issues[0]?.path).toEqual(["cards", 0, "marks"]);

    for (const marks of [[1, 1], [-1], [0.5]]) {
      expect(
        readingGridDataSchema.safeParse({
          cards: [card("سَلَامًا", "salāman", { marks })],
        }).success,
      ).toBe(false);
    }
  });

  it("gehört zur Union der Übungen", () => {
    expect(
      exerciseContentSchema.safeParse({
        type: "READING_GRID",
        data: { cards: [card("بَ", "ba")] },
      }).success,
    ).toBe(true);
  });
});

describe("Lesetafel: Logik", () => {
  it("Aufnahmen nur für die ganzen Karten, nicht für die Teile", () => {
    const exercise = exerciseContentSchema.parse({
      type: "READING_GRID",
      data: {
        cards: [
          card("دَرَجَ", "daraja", { parts: ["دَ", "رَ", "جَ"] }),
          card("بَ", "ba"),
        ],
      },
    });
    expect(exerciseAudioTexts(exercise)).toEqual(["دَرَجَ", "بَ"]);
  });

  it("Reihenfolge: der Reihe nach oder gemischt, ohne Karte zu verlieren", () => {
    expect(readingOrder(4, false)).toEqual([0, 1, 2, 3]);
    for (let seed = 0; seed < 20; seed++) {
      const order = readingOrder(6, true, seededRandom(String(seed)));
      expect([...order].sort()).toEqual([0, 1, 2, 3, 4, 5]);
      // Gemischt beginnt nie mit der ersten Karte.
      expect(order[0]).not.toBe(0);
    }
    expect(readingOrder(1, true)).toEqual([0]);
  });

  it("seededRandom: gleicher Text → gleiche Folge, Werte in [0, 1)", () => {
    const a = seededRandom("كَتَبَ");
    const b = seededRandom("كَتَبَ");
    const values = Array.from({ length: 50 }, () => a());
    expect(Array.from({ length: 50 }, () => b())).toEqual(values);
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(seededRandom("ذَهَبَ")()).not.toBe(values[0]);
  });

  it("liest „Mehrere einfügen“ Zeile für Zeile", () => {
    expect(
      parseReadingCardLines(
        "كَتَبَ | kataba | er schrieb\n\n  دَرَجَ | daraja | | دَ رَ  جَ \r\nبَ\nقَالَ | qāla | | | 2, 3",
      ),
    ).toEqual([
      {
        text: "كَتَبَ",
        transliteration: "kataba",
        meaning: "er schrieb",
        parts: [],
        marks: [],
      },
      {
        text: "دَرَجَ",
        transliteration: "daraja",
        meaning: "",
        parts: ["دَ", "رَ", "جَ"],
        marks: [],
      },
      { text: "بَ", transliteration: "", meaning: "", parts: [], marks: [] },
      {
        text: "قَالَ",
        transliteration: "qāla",
        meaning: "",
        parts: [],
        marks: [1, 2],
      },
    ]);
  });

  it("macht aus jeder Karte eine Karteikarte", () => {
    const exercise = {
      id: "00000000-0000-4000-8000-000000000001",
      title: "Tafel",
      ...exerciseContentSchema.parse({
        type: "READING_GRID",
        data: {
          cards: [
            card("كَتَبَ", "kataba", { meaning: "er schrieb" }),
            card("بَ", "ba"),
          ],
        },
      }),
    };
    const cards = cardsFromExercises([exercise], "Kurze Vokale");
    expect(cards.map((c) => [c.front, c.back, c.audioText])).toEqual([
      ["كَتَبَ", "kataba – er schrieb", "كَتَبَ"],
      ["بَ", "ba", "بَ"],
    ]);
  });
});
