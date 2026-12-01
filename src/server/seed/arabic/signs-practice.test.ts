import { describe, expect, it } from "vitest";
import { letterClusters } from "@/shared/harakat";
import { exerciseInputSchema } from "@/shared/schemas/exercises";
import { signsLessons } from "./signs";
import { longVowelMarks, marksWithSign, signsPractice } from "./signs-practice";

describe("Markierungen ausrechnen", () => {
  it("Langvokale: ا nach a, ي nach i, و nach u – auch im Lām-Alif-Block", () => {
    expect(longVowelMarks("قَالَ")).toEqual([1]);
    expect(longVowelMarks("كِتَابٌ")).toEqual([2]);
    expect(longVowelMarks("كَبِيرٌ")).toEqual([2]);
    expect(longVowelMarks("يَقُولُ")).toEqual([2]);
    // سَ | لَا | مٌ → der Lām-Alif-Block ist der Langvokal.
    expect(longVowelMarks("سَلَامٌ")).toEqual([1]);
    expect(longVowelMarks("صَلَّى")).toEqual([2]);
    // Kein Langvokal: Wāw/Yā mit eigenem Vokal oder nach anderem Vokal.
    expect(longVowelMarks("وَلَدٌ")).toEqual([]);
    expect(longVowelMarks("يَوْمٌ")).toEqual([]);
  });

  it("Zeichen: Sukūn, Schadda, Madda", () => {
    expect(marksWithSign("مَسْجِدٌ", "ْ")).toEqual([1]);
    expect(marksWithSign("مُحَمَّدٌ", "ّ")).toEqual([2]);
    expect(marksWithSign("قُرْآنٌ", "ٓآ")).toEqual([2]);
  });
});

describe("Tafeln für Level 2", () => {
  it("hängen an den richtigen Lektionen – nach den bisherigen Übungen", () => {
    for (const [slug, grids] of Object.entries(signsPractice)) {
      const lesson = signsLessons.find((l) => l.slug === slug);
      expect(lesson, slug).toBeDefined();
      const titles = lesson!.exercises!.map((e) => e.title);
      expect(titles.slice(-grids.length)).toEqual(grids.map((g) => g.title));
      expect(new Set(titles).size).toBe(titles.length);
    }
  });

  it("sind gültig und haben die Markierungen, die das Heft farbig druckt", () => {
    for (const [slug, grids] of Object.entries(signsPractice)) {
      for (const grid of grids) {
        expect(exerciseInputSchema.safeParse(grid).success, grid.title).toBe(
          true,
        );
        if (grid.type !== "READING_GRID") throw new Error(grid.title);
        for (const card of grid.data.cards) {
          const marks = card.marks ?? [];
          if (slug === "tanwin") {
            // Tanwīn-Tafeln: Vokale farbig statt Markierung.
            expect(grid.data.colorVowels).toBe(true);
            expect(card.text).toMatch(/[ً-ٍ]/);
          } else {
            expect(marks.length, `${grid.title}: ${card.text}`).toBeGreaterThan(
              0,
            );
            const count = letterClusters(card.text).length;
            expect(marks.every((mark) => mark < count)).toBe(true);
          }
        }
      }
    }
  });
});
