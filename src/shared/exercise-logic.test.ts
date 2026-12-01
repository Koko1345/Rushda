import { describe, expect, it } from "vitest";
import { tatweel } from "@/shared/arabic-letters";
import {
  buildHarakatQuestions,
  vowelSiblings,
  buildLetterQuestions,
  exerciseAudioTexts,
  lineText,
  nextQuestion,
  recordAnswer,
  shuffle,
  splitSyllableInput,
  startRounds,
  wordOf,
} from "@/shared/exercise-logic";
import {
  exerciseContentSchema,
  exerciseInputSchema,
  textReadingDataSchema,
} from "@/shared/schemas/exercises";

/** Feste "Zufalls"-Folge, damit die Tests immer gleich laufen. */
function seeded(seed = 42) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

describe("shuffle", () => {
  it("behält alle Elemente und ändert das Original nicht", () => {
    const original = [1, 2, 3, 4, 5];
    const mixed = shuffle(original, seeded());
    expect(mixed.toSorted()).toEqual(original);
    expect(original).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("buildLetterQuestions", () => {
  const data = {
    letters: ["ba", "ta", "tha", "nun", "ya"],
    mode: "FORM_TO_NAME" as const,
    allForms: false,
    questionCount: 12,
  };

  it("erzeugt die gewünschte Anzahl, jede Frage mit 4 Antworten inkl. der richtigen", () => {
    const questions = buildLetterQuestions(data, seeded());
    expect(questions).toHaveLength(12);
    for (const question of questions) {
      expect(question.options).toHaveLength(4);
      expect(question.options).toContain(question.letter);
      expect(new Set(question.options).size).toBe(4);
      expect(question.shown).toBe(question.letter.char);
    }
  });

  it("fragt jeden Buchstaben ähnlich oft und nie zweimal direkt nacheinander", () => {
    const questions = buildLetterQuestions(data, seeded(7));
    const counts = new Map<string, number>();
    for (const [index, question] of questions.entries()) {
      counts.set(question.letter.id, (counts.get(question.letter.id) ?? 0) + 1);
      expect(question.letter).not.toBe(questions[index - 1]?.letter);
    }
    expect(
      Math.max(...counts.values()) - Math.min(...counts.values()),
    ).toBeLessThanOrEqual(1);
  });

  it("zeigt bei „alle Formen“ auch Formen mit Tatweel", () => {
    const questions = buildLetterQuestions(
      { ...data, allForms: true, questionCount: 30 },
      seeded(3),
    );
    expect(questions.some((q) => q.shown.includes(tatweel))).toBe(true);
  });

  it("kommt mit nur zwei Buchstaben aus (2 Antworten)", () => {
    const questions = buildLetterQuestions(
      { ...data, letters: ["ba", "ta"], questionCount: 3 },
      seeded(),
    );
    expect(questions.every((q) => q.options.length === 2)).toBe(true);
  });
});

describe("buildLetterQuestions mit Gruppen", () => {
  const data = {
    letters: [
      "sin",
      "sad",
      "ta",
      "tta",
      "dal",
      "dad",
      "dhal",
      "zza",
      "kaf",
      "qaf",
    ],
    mode: "SOUND_TO_LETTER" as const,
    allForms: false,
    questionCount: 30,
    groups: [
      ["sin", "sad"],
      ["ta", "tta"],
      ["dal", "dad", "dhal", "zza"],
      ["kaf", "qaf"],
    ],
  };

  it("die ganze Gruppe steht immer zur Wahl", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const question of buildLetterQuestions(data, seeded(seed))) {
        const group = data.groups.find((g) => g.includes(question.letter.id))!;
        const options = question.options.map((option) => option.id);
        for (const id of group)
          expect(options, question.letter.id).toContain(id);
        expect(new Set(options).size).toBe(4);
      }
    }
  });

  it("ohne Gruppen wie bisher: vier verschiedene Antworten", () => {
    const questions = buildLetterQuestions(
      { ...data, groups: undefined },
      seeded(3),
    );
    expect(questions).toHaveLength(30);
    for (const q of questions) expect(new Set(q.options).size).toBe(4);
  });

  it("Schema: Gruppen nur aus gewählten Buchstaben, keiner doppelt", () => {
    const parse = (groups: string[][]) =>
      exerciseInputSchema.safeParse({
        title: "Hören",
        type: "LETTER_RECOGNITION",
        data: { ...data, groups },
      }).success;
    expect(parse(data.groups)).toBe(true);
    expect(parse([["sin", "ba"]])).toBe(false);
    expect(
      parse([
        ["sin", "sad"],
        ["sad", "ta"],
      ]),
    ).toBe(false);
    expect(parse([["sin"]])).toBe(false);
  });
});

describe("buildHarakatQuestions", () => {
  it("fragt jede Silbe einmal, Antworten aus den anderen Silben", () => {
    const items = [
      { text: "بَ", transliteration: "ba" },
      { text: "بِ", transliteration: "bi" },
      { text: "بُ", transliteration: "bu" },
    ];
    const questions = buildHarakatQuestions({ items }, seeded());
    expect(questions.map((q) => q.text).toSorted()).toEqual(
      items.map((i) => i.text).toSorted(),
    );
    for (const question of questions) {
      expect(question.options.toSorted()).toEqual(["ba", "bi", "bu"]);
    }
  });

  it("jeder Buchstabe einmal: falsche Antworten = derselbe Buchstabe mit anderen Vokalen", () => {
    const items = [
      { text: "بِ", transliteration: "bi" },
      { text: "كَ", transliteration: "ka" },
      { text: "سُ", transliteration: "su" },
      { text: "جِ", transliteration: "dschi" },
      { text: "أَ", transliteration: "ʾa" },
    ];
    const questions = buildHarakatQuestions({ items }, seeded());
    const bi = questions.find((q) => q.text === "بِ")!;
    expect(bi.options).toHaveLength(4);
    expect(bi.options).toEqual(expect.arrayContaining(["ba", "bi", "bu"]));
    const dschi = questions.find((q) => q.text === "جِ")!;
    expect(dschi.options).toEqual(
      expect.arrayContaining(["dscha", "dschi", "dschu"]),
    );
  });

  it("vowelSiblings nur für einfache Silben", () => {
    expect(vowelSiblings("ba")).toEqual(["bi", "bu"]);
    expect(vowelSiblings("ʾu")).toEqual(["ʾa", "ʾi"]);
    expect(vowelSiblings("scha")).toEqual(["schi", "schu"]);
    expect(vowelSiblings("rabba")).toEqual([]);
    expect(vowelSiblings("min")).toEqual([]);
    expect(vowelSiblings("bā")).toEqual([]);
  });
});

describe("Silben", () => {
  it("trennt die Eingabe der Verwaltung", () => {
    expect(splitSyllableInput(" كَ - تَ-بَ ")).toEqual(["كَ", "تَ", "بَ"]);
    expect(splitSyllableInput("مَدْ | رَ | سَةٌ")).toEqual([
      "مَدْ",
      "رَ",
      "سَةٌ",
    ]);
  });

  it("setzt das Wort aus den Silben zusammen", () => {
    expect(wordOf({ syllables: ["كَ", "تَ", "بَ"] })).toBe("كَتَبَ");
  });
});

describe("exerciseAudioTexts", () => {
  it("sammelt Buchstaben, Silben und ganze Wörter", () => {
    expect(
      exerciseAudioTexts({
        type: "LETTER_RECOGNITION",
        data: {
          letters: ["ba", "ta"],
          mode: "SOUND_TO_LETTER",
          allForms: false,
          questionCount: 5,
          groups: [],
        },
      }),
    ).toEqual(["ب", "ت"]);
    expect(
      exerciseAudioTexts({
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
      }),
    ).toEqual(["كَ", "تَ", "بَ", "كَتَبَ"]);
  });
});

describe("Schemas der Übungen", () => {
  it("prüft die Daten passend zum Typ", () => {
    const result = exerciseContentSchema.safeParse({
      type: "HARAKAT_READING",
      data: { letters: ["ba", "ta"], mode: "FORM_TO_NAME", questionCount: 5 },
    });
    expect(result.success).toBe(false);
  });

  it("normalisiert arabischen Text (Harakat-Reihenfolge, unsichtbare Zeichen)", () => {
    const parsed = exerciseInputSchema.parse({
      title: "Shadda",
      type: "HARAKAT_READING",
      data: {
        items: [
          { text: "بَّ‏", transliteration: "bba" },
          { text: "تَّ", transliteration: "tta" },
        ],
      },
    });
    expect(
      parsed.type === "HARAKAT_READING" && parsed.data.items[0]!.text,
    ).toBe("بَّ");
  });

  it.each([
    ["unbekannter Buchstabe", { letters: ["ba", "xyz"] }],
    ["nur ein Buchstabe", { letters: ["ba"] }],
    ["doppelter Buchstabe", { letters: ["ba", "ba"] }],
    ["zu wenige Fragen", { questionCount: 2 }],
  ])("lehnt bei „Buchstaben erkennen“ ab: %s", (_label, change) => {
    const result = exerciseContentSchema.safeParse({
      type: "LETTER_RECOGNITION",
      data: {
        letters: ["ba", "ta"],
        mode: "FORM_TO_NAME",
        questionCount: 5,
        ...change,
      },
    });
    expect(result.success).toBe(false);
  });

  it.each([
    [
      "Silbe ohne Arabisch",
      [
        { text: "ba", transliteration: "ba" },
        { text: "بِ", transliteration: "bi" },
      ],
    ],
    [
      "gleiche Umschrift",
      [
        { text: "بَ", transliteration: "ba" },
        { text: "بَا", transliteration: "ba" },
      ],
    ],
    ["nur eine Silbe", [{ text: "بَ", transliteration: "ba" }]],
  ])("lehnt bei „Harakat lesen“ ab: %s", (_label, items) => {
    expect(
      exerciseContentSchema.safeParse({
        type: "HARAKAT_READING",
        data: { items },
      }).success,
    ).toBe(false);
  });

  it("lehnt ein Wort ohne Silben ab", () => {
    expect(
      exerciseContentSchema.safeParse({
        type: "SYLLABLE_READING",
        data: { words: [{ syllables: [], transliteration: "x" }] },
      }).success,
    ).toBe(false);
  });
});

describe("Sätze und Verse", () => {
  const line = {
    words: [
      { text: "بِسْمِ", transliteration: "bismi", meaning: "" },
      { text: "ٱللَّهِ", transliteration: "llāhi", meaning: "" },
    ],
    translation: "",
    verse: 1,
  };

  it("Aufnahmen: jedes Wort und die ganze Zeile", () => {
    expect(
      exerciseAudioTexts({
        type: "TEXT_READING",
        data: { quran: true, reference: "", lines: [line] },
      }),
    ).toEqual(["بِسْمِ", "ٱللَّهِ", "بِسْمِ ٱللَّهِ"]);
    expect(lineText(line)).toBe("بِسْمِ ٱللَّهِ");
  });

  it("zu lange Zeilen werden abgelehnt (Schlüssel der Aufnahme)", () => {
    const long = {
      words: Array.from({ length: 40 }, () => ({
        text: "ٱلرَّحْمَٰنِ".repeat(2),
        transliteration: "x",
      })),
    };
    expect(textReadingDataSchema.safeParse({ lines: [long] }).success).toBe(
      false,
    );
  });
});

describe("buildLetterQuestions – gemischt", () => {
  it("fragt bei MIXED genau die Hälfte zum Hören, sonst nach Art", () => {
    const base = {
      letters: ["alif", "ba", "ta", "tha", "jim", "hha", "kha"],
      allForms: false,
      questionCount: 14,
    };
    const mixed = buildLetterQuestions(
      { ...base, mode: "MIXED" as const },
      seeded(3),
    );
    expect(mixed.filter((q) => q.hearing)).toHaveLength(7);
    expect(
      buildLetterQuestions(
        { ...base, mode: "SOUND_TO_LETTER" as const },
        seeded(),
      ).every((q) => q.hearing),
    ).toBe(true);
    expect(
      buildLetterQuestions(
        { ...base, mode: "FORM_TO_NAME" as const },
        seeded(),
      ).some((q) => q.hearing),
    ).toBe(false);
  });
});

describe("Runden mit Wiederholung", () => {
  it("wiederholt falsche Antworten, bis alle einmal richtig waren – Ergebnis zählt den ersten Durchgang", () => {
    let state = startRounds(["a", "b", "c"]);
    // Runde 1: a richtig, b falsch, c falsch
    state = nextQuestion(recordAnswer(state, true));
    state = nextQuestion(recordAnswer(state, false));
    state = recordAnswer(state, false);
    state = nextQuestion(state, (q) => q, seeded());
    expect(state.round).toBe(2);
    expect([...state.queue].sort()).toEqual(["b", "c"]);
    expect(state.finished).toBe(false);
    // Runde 2: die erste der beiden wieder falsch, die zweite richtig
    const stillWrong = state.queue[0];
    state = nextQuestion(recordAnswer(state, false));
    state = nextQuestion(recordAnswer(state, true), (q) => q, seeded());
    expect(state.round).toBe(3);
    expect(state.queue).toEqual([stillWrong]);
    // Runde 3: richtig → fertig
    state = nextQuestion(recordAnswer(state, true));
    expect(state.finished).toBe(true);
    expect(state.firstCorrect).toBe(1);
    expect(state.firstTotal).toBe(3);
  });

  it("ohne Fehler ist nach der ersten Runde Schluss", () => {
    let state = startRounds([1, 2]);
    state = nextQuestion(recordAnswer(state, true));
    state = nextQuestion(recordAnswer(state, true));
    expect(state).toMatchObject({ finished: true, round: 1, firstCorrect: 2 });
  });
});
