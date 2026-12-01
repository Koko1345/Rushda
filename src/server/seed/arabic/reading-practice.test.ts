import { letterIds } from "@/shared/arabic-letters";
import { describe, expect, it } from "vitest";
import { arabicLetters, heavyLetterIds } from "@/shared/arabic-letters";
import { exerciseAudioTexts } from "@/shared/exercise-logic";
import { basicSyllables } from "@/shared/harakat";
import {
  exerciseInputSchema,
  readingGridDataSchema,
} from "@/shared/schemas/exercises";
import { quizInputSchema } from "@/shared/schemas/quizzes";
import { alphabetLessons } from "./alphabet";
import { quranLessons } from "./quran";
import { signsLessons } from "./signs";

// Lesetafeln dürfen nur Zeichen enthalten, die bis zu ihrer Lektion schon
// eingeführt sind – sonst stolpern Lernende über Unbekanntes (z. B. eine Hamza
// in einer Tafel zu den kurzen Vokalen).

/** Welche Lektion welche Zeichen einführt (Buchstaben gelten von Anfang an). */
const introducedBy: Record<string, string> = {
  // Fatha, Kasra, Ḍamma – und Alif mit Ḥaraka trägt eine Hamza (أَ إِ أُ),
  // wie auf der Buchstabenseite (Lesetafel aller Buchstaben in dieser Lektion).
  "kurze-vokale": "َُِأإ",
  sukun: "ْ", // Sukūn
  shadda: "ّ", // Schadda
  "besondere-buchstaben": "ءأإؤئةى",
  tanwin: "ًٌٍ",
  "madd-zeichen": "آٓ",
  "hamzat-al-wasl": "ٱ",
  "kleines-alif-und-stumme-buchstaben": "ٰ",
};

const lessonsInOrder = [...alphabetLessons, ...signsLessons, ...quranLessons];

describe("Lesetafeln in den Startdaten", () => {
  it("nutzen nur Zeichen, die bis zu ihrer Lektion eingeführt sind", () => {
    const allowed = new Set([...arabicLetters.map((l) => l.char), " "]);
    const problems: string[] = [];
    for (const lesson of lessonsInOrder) {
      for (const char of introducedBy[lesson.slug] ?? "") allowed.add(char);
      for (const exercise of lesson.exercises ?? []) {
        if (exercise.type !== "READING_GRID") continue;
        for (const card of exercise.data.cards) {
          for (const text of [card.text, ...(card.parts ?? [])]) {
            const unknown = [...text].filter((char) => !allowed.has(char));
            if (unknown.length > 0) {
              problems.push(
                `${lesson.slug} / ${exercise.title} / ${card.text}: ${unknown.join(" ")}`,
              );
            }
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it("die Lektionen in introducedBy gibt es wirklich (Tippfehler-Schutz)", () => {
    const slugs = new Set(lessonsInOrder.map((lesson) => lesson.slug));
    for (const slug of Object.keys(introducedBy)) {
      expect(slugs.has(slug), slug).toBe(true);
    }
  });

  it("Level 1 in der Reihenfolge der Lese-Hefte", () => {
    expect(alphabetLessons.map((lesson) => lesson.slug)).toEqual([
      "schrift-und-leserichtung",
      "alphabet-gemischt",
      "aufgaben-zu-den-buchstaben",
      "buchstaben-verbinden",
      "kurze-vokale",
      "aehnliche-laute",
      "sukun",
      "shadda",
      "besondere-buchstaben",
    ]);
  });

  it("Aufgaben zu den Buchstaben: 4 × 7 Buchstaben (gemischt) und alle 28", () => {
    const lesson = alphabetLessons.find(
      (l) => l.slug === "aufgaben-zu-den-buchstaben",
    )!;
    const recognition = lesson.exercises ?? [];
    expect(recognition).toHaveLength(5);
    const groups = recognition
      .slice(0, 4)
      .map((e) => (e.type === "LETTER_RECOGNITION" ? e.data : null));
    // Jede Gruppe 7 Buchstaben, zusammen genau das Alphabet in Reihenfolge.
    expect(groups.flatMap((g) => g?.letters ?? [])).toEqual(letterIds);
    for (const group of groups) {
      expect(group?.letters).toHaveLength(7);
      expect(group?.mode).toBe("MIXED");
    }
    expect(recognition.every((e) => e.type === "LETTER_RECOGNITION")).toBe(
      true,
    );
    expect(recognition.at(-1)?.title).toBe("Alle 28 Buchstaben");
    // Titel eindeutig (der Seed erkennt Übungen am Titel).
    const titles = recognition.map((e) => e.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const exercise of recognition) {
      expect(exerciseInputSchema.safeParse(exercise).success).toBe(true);
    }
    expect(quizInputSchema.safeParse(lesson.quiz).success).toBe(true);
  });

  it("Kurze Vokale: Lesetafel aller Buchstaben vor den Aufgaben, Silben und Wörter", () => {
    const lesson = alphabetLessons.find((l) => l.slug === "kurze-vokale")!;
    // Seit 25.11.2026 mit der früheren Lektion „Die Harakat an den Buchstaben“.
    expect(lesson.exercises?.map((e) => e.title)).toEqual([
      "Lesetafel: Fatḥa, Kasra, Ḍamma an allen Buchstaben",
      "Harakat lesen: alle Buchstaben",
      // Seit 28.11.2026 aus der früheren Lektion „Lesetraining: kurze Vokale“.
      "Lesetafel: getrennt und zusammen",
      "Lesetafel: Wörter mit Fatha",
      "Lesetafel: Wörter mit Kasra",
      "Lesetafel: Wörter mit Ḍamma",
    ]);
    // Seit 01.12.2026 ohne Lektions-Quiz.
    expect(lesson.quiz).toBeUndefined();
    const grid = lesson.exercises?.[0];
    if (grid?.type !== "READING_GRID") throw new Error("Tafel fehlt");
    const data = readingGridDataSchema.parse(grid.data);
    expect(data.splitWords).toBe(true);
    expect(data.cards).toHaveLength(28);
    expect(data.cards[1]).toMatchObject({
      text: "بَ بِ بُ",
      transliteration: "ba bi bu",
    });
    // Jede Silbe hat denselben Aussprache-Text wie in der Buchstaben-Übersicht.
    expect(exerciseAudioTexts({ type: "READING_GRID", data }).sort()).toEqual(
      arabicLetters.flatMap((l) => basicSyllables(l.char)).sort(),
    );
  });

  it("Wort-Tafeln in „Die kurzen Vokale“: nur der Reihe nach, alle gültig", () => {
    const slugs = alphabetLessons.map((lesson) => lesson.slug);
    expect(slugs).not.toContain("lesetraining-kurze-vokale");
    const lesson = alphabetLessons.find((l) => l.slug === "kurze-vokale")!;
    const grids = (lesson.exercises ?? []).filter(
      (e) => e.type === "READING_GRID",
    );
    // Die große Tafel aller Buchstaben (ohne Quiz) und vier Wort-Tafeln.
    expect(
      grids.map((e) => readingGridDataSchema.parse(e.data).fixedOrder),
    ).toEqual([false, true, true, true, true]);
    for (const exercise of lesson.exercises ?? []) {
      expect(exerciseInputSchema.safeParse(exercise).success).toBe(true);
    }
    expect(lesson.exercises?.some((e) => e.type === "SYLLABLE_READING")).toBe(
      false,
    );
  });

  it("Alphabet gemischt: 28 Karten zum Umdrehen, genau die stark betonten markiert", () => {
    const grid = alphabetLessons
      .flatMap((lesson) => lesson.exercises ?? [])
      .find((e) => e.title === "Alphabet gemischt");
    if (grid?.type !== "READING_GRID") throw new Error("Tafel fehlt");
    expect(grid.data.cards).toHaveLength(28);
    expect(grid.data.flipCards).toBe(true);
    expect(grid.data.startShuffled).toBe(true);
    const marked = grid.data.cards
      .filter((card) => (card.marks ?? []).length > 0)
      .map((card) => card.text);
    expect(marked).toEqual(
      arabicLetters.filter((l) => heavyLetterIds.has(l.id)).map((l) => l.char),
    );
    expect(marked.join("")).toBe("خصضطظغق");
  });
});
