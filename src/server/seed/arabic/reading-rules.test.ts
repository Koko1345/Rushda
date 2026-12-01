import { describe, expect, it } from "vitest";
import { exerciseInputSchema } from "@/shared/schemas/exercises";
import { quizInputSchema } from "@/shared/schemas/quizzes";
import { allahLesson, allahMarks } from "./reading-rules";
import { signsLessons } from "./signs";

describe("Markierungen der Leseregeln", () => {
  it("Allāh: der ganze Block – in لِلَّهِ das Lām mit Schadda", () => {
    expect(allahMarks("اللَّهُ")).toEqual([0]);
    // بِ | سْ | مِ | (Leerzeichen) | اللَّهِ
    expect(allahMarks("بِسْمِ اللَّهِ")).toEqual([4]);
    expect(allahMarks("بِاللَّهِ")).toEqual([1]);
    // لِ | لَّ | هِ
    expect(allahMarks("لِلَّهِ")).toEqual([1]);
    expect(allahMarks("كَتَبَ")).toEqual([]);
  });
});

describe("Lektion „Das Wort Allāh“", () => {
  it("steht direkt nach „Hamzat al-waṣl“ und ist veröffentlicht", () => {
    const slugs = signsLessons.map((lesson) => lesson.slug);
    const wasl = slugs.indexOf("hamzat-al-wasl");
    expect(slugs[wasl + 1]).toBe("das-wort-allah");
    expect(allahLesson.published).toBe(true);
  });

  it("Quiz und Tafeln sind gültig; jede Karte hat ihre Markierung", () => {
    for (const lesson of [allahLesson]) {
      expect(quizInputSchema.safeParse(lesson.quiz).success, lesson.slug).toBe(
        true,
      );
      for (const exercise of lesson.exercises ?? []) {
        expect(exerciseInputSchema.safeParse(exercise).success).toBe(true);
        if (exercise.type !== "READING_GRID") throw new Error(exercise.title);
        for (const card of exercise.data.cards) {
          expect(
            (card.marks ?? []).length,
            `${exercise.title}: ${card.text}`,
          ).toBe(1);
        }
      }
    }
  });
});
