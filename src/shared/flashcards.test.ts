import { describe, expect, it } from "vitest";
import {
  addDays,
  berlinDay,
  buildSession,
  type Card,
  type CardProgress,
  cardsFromExercises,
  currentStreak,
  newCardsPerDay,
  nextReview,
} from "@/shared/flashcards";
import type { ViewerExercise } from "@/shared/schemas/exercises";

describe("Tage nach deutscher Zeit", () => {
  it("23:30 UTC ist in Deutschland schon der nächste Tag", () => {
    // 9. Oktober 2026, 23:30 UTC = 10. Oktober, 01:30 in Berlin (Sommerzeit)
    expect(berlinDay(new Date("2026-10-09T23:30:00Z"))).toBe("2026-10-10");
    expect(berlinDay(new Date("2026-10-09T21:30:00Z"))).toBe("2026-10-09");
  });

  it("addiert über Monats- und Jahresgrenzen", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("nextReview (Leitner)", () => {
  const today = "2026-10-09";
  it("neue Karte, gewusst → Fach 1, morgen", () => {
    expect(nextReview(0, "good", today)).toEqual({
      box: 1,
      dueOn: "2026-10-10",
    });
  });

  it("gewusst schiebt ein Fach weiter, längstens Fach 5 (16 Tage)", () => {
    expect(nextReview(2, "good", today)).toEqual({
      box: 3,
      dueOn: "2026-10-13",
    });
    expect(nextReview(5, "good", today)).toEqual({
      box: 5,
      dueOn: "2026-10-25",
    });
  });

  it("schwer: Fach bleibt; nochmal: zurück in Fach 1, heute", () => {
    expect(nextReview(3, "hard", today)).toEqual({
      box: 3,
      dueOn: "2026-10-13",
    });
    expect(nextReview(0, "hard", today)).toEqual({
      box: 1,
      dueOn: "2026-10-10",
    });
    expect(nextReview(4, "again", today)).toEqual({ box: 1, dueOn: today });
  });
});

describe("currentStreak", () => {
  const today = "2026-10-09";
  it("zählt Tage in Folge bis heute", () => {
    const days = new Set(["2026-10-07", "2026-10-08", "2026-10-09"]);
    expect(currentStreak(days, today)).toBe(3);
  });

  it("heute noch offen: Serie bis gestern bleibt bestehen", () => {
    const days = new Set(["2026-10-07", "2026-10-08"]);
    expect(currentStreak(days, today)).toBe(2);
  });

  it("eine Lücke beendet die Serie", () => {
    const days = new Set(["2026-10-05", "2026-10-06", "2026-10-09"]);
    expect(currentStreak(days, today)).toBe(1);
    expect(currentStreak(new Set(["2026-10-07"]), today)).toBe(0);
  });
});

describe("cardsFromExercises", () => {
  const exercises: ViewerExercise[] = [
    {
      id: "e1",
      title: "Buchstaben",
      type: "LETTER_RECOGNITION",
      data: {
        letters: ["ba", "ta"],
        mode: "FORM_TO_NAME",
        allForms: false,
        questionCount: 5,
        groups: [],
      },
    },
    {
      id: "e2",
      title: "Harakat",
      type: "HARAKAT_READING",
      data: {
        items: [
          { text: "بَ", transliteration: "ba" },
          { text: "بِ", transliteration: "bi" },
        ],
      },
    },
    {
      id: "e3",
      title: "Wörter",
      type: "SYLLABLE_READING",
      data: {
        words: [
          {
            syllables: ["كَ", "تَ", "بَ"],
            transliteration: "kataba",
            meaning: "er schrieb",
          },
        ],
      },
    },
  ];

  it("macht aus Buchstaben, Silben und Wörtern Karten mit Aussprache", () => {
    const cards = cardsFromExercises(exercises, "Lektion 1");
    expect(cards.map((card) => card.key)).toEqual([
      "letter:ba",
      "letter:ta",
      "text:بَ",
      "text:بِ",
      "text:كَتَبَ",
    ]);
    expect(cards[0]).toMatchObject({
      front: "ب",
      audioText: "ب",
      lessonTitle: "Lektion 1",
    });
    expect(cards[0]!.back).toContain("Bā");
    expect(cards[4]).toMatchObject({
      front: "كَتَبَ",
      back: "kataba – er schrieb",
    });
  });
});

describe("Karten aus Sätzen und Versen", () => {
  it("jedes Wort eine Karte mit Umschrift und Bedeutung", () => {
    const cards = cardsFromExercises(
      [
        {
          id: "e4",
          title: "Basmala",
          type: "TEXT_READING",
          data: {
            quran: true,
            reference: "",
            lines: [
              {
                words: [
                  {
                    text: "بِسْمِ",
                    transliteration: "bismi",
                    meaning: "im Namen",
                  },
                  { text: "ٱللَّهِ", transliteration: "llāhi", meaning: "" },
                ],
                translation: "",
                verse: 1,
              },
            ],
          },
        },
      ],
      "Al-Fātiḥa",
    );
    expect(cards.map((card) => [card.front, card.back])).toEqual([
      ["بِسْمِ", "bismi – im Namen"],
      ["ٱللَّهِ", "llāhi"],
    ]);
  });
});

describe("buildSession", () => {
  const today = "2026-10-09";
  const card = (key: string): Card => ({
    key,
    source: "text",
    front: key,
    back: key,
    audioText: null,
    lessonTitle: "L",
  });
  const state = (
    dueOn: string,
    box = 1,
    firstReviewedOn = "2026-10-01",
  ): CardProgress => ({ box, dueOn, firstReviewedOn });

  it("zuerst fällige (am längsten überfällig), dann neue; nicht fällige fehlen", () => {
    const progress = new Map([
      ["b", state("2026-10-09")],
      ["c", state("2026-10-05")],
      ["d", state("2026-10-20")],
    ]);
    const { session, dueCount, newCount } = buildSession(
      [card("a"), card("b"), card("c"), card("d")],
      progress,
      today,
    );
    expect(session.map((c) => c.key)).toEqual(["c", "b", "a"]);
    expect([dueCount, newCount]).toEqual([2, 1]);
  });

  it(`höchstens ${newCardsPerDay} neue Karten pro Tag – heute eingeführte zählen mit`, () => {
    const cards = Array.from({ length: 30 }, (_, i) => card(`n${i}`));
    expect(buildSession(cards, new Map(), today).newCount).toBe(newCardsPerDay);
    const progress = new Map([
      ["x1", state("2026-10-10", 1, today)],
      ["x2", state("2026-10-10", 1, today)],
      ["x3", state("2026-10-10", 1, today)],
    ]);
    expect(buildSession(cards, progress, today).newCount).toBe(
      newCardsPerDay - 3,
    );
  });

  it("doppelte Karten (gleiche Silbe in zwei Lektionen) nur einmal", () => {
    expect(
      buildSession([card("a"), card("a")], new Map(), today).session,
    ).toHaveLength(1);
  });
});
