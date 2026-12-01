import { describe, expect, it } from "vitest";
import { seedSections } from "@/server/seed/data";
import { lessonGoals } from "@/server/seed/lesson-goals";
import { lessonSummaries } from "@/server/seed/lesson-summaries";
import {
  courseInputSchema,
  lessonInputSchema,
  sectionInputSchema,
} from "@/shared/schemas/content";
import { exerciseInputSchema } from "@/shared/schemas/exercises";
import { quizInputSchema } from "@/shared/schemas/quizzes";
import { slugPattern } from "@/shared/slug";
import { contentBlockAudioTexts } from "@/shared/content-blocks";

const someUuid = "00000000-0000-4000-8000-000000000000";
const unique = (values: string[]) => new Set(values).size === values.length;

describe("Startdaten", () => {
  it("enthält die Bereiche aus der Roadmap", () => {
    expect(seedSections.map((s) => s.slug)).toEqual([
      "arabisch",
      "arabisch-lesen",
      "arabisch-verstehen",
      "wissen",
      "exklusive-inhalte",
    ]);
  });

  it("Unterbereiche: Eltern stehen davor und sind selbst oberste Bereiche", () => {
    seedSections.forEach((section, index) => {
      if (!section.parent) return;
      const parentIndex = seedSections.findIndex(
        (other) => other.slug === section.parent,
      );
      expect(parentIndex).toBeGreaterThanOrEqual(0);
      expect(parentIndex).toBeLessThan(index);
      expect(seedSections[parentIndex]!.parent).toBeUndefined();
    });
  });

  it("jede Lektion hat Kurzbeschreibung und Lernziel – keine verwaisten Schlüssel", () => {
    const keys = seedSections.flatMap((section) =>
      section.courses.flatMap((course) =>
        course.lessons.map(
          (lesson) => `${section.slug}/${course.slug}/${lesson.slug}`,
        ),
      ),
    );
    for (const texts of [lessonGoals, lessonSummaries]) {
      expect(Object.keys(texts).sort()).toEqual([...keys].sort());
      for (const text of Object.values(texts)) {
        expect(text.length).toBeGreaterThan(0);
        expect(text.length).toBeLessThanOrEqual(200);
      }
    }
  });

  it("hat gültige, eindeutige Slugs auf jeder Ebene", () => {
    expect(unique(seedSections.map((s) => s.slug))).toBe(true);
    for (const section of seedSections) {
      expect(section.slug).toMatch(slugPattern);
      expect(unique(section.courses.map((c) => c.slug))).toBe(true);
      for (const course of section.courses) {
        expect(course.slug).toMatch(slugPattern);
        expect(unique(course.lessons.map((l) => l.slug))).toBe(true);
        for (const lesson of course.lessons) {
          expect(lesson.slug).toMatch(slugPattern);
        }
      }
    }
  });

  it("besteht dieselben Prüfungen wie Eingaben aus der Verwaltung", () => {
    for (const section of seedSections) {
      expect(sectionInputSchema.safeParse(section).success).toBe(true);
      for (const course of section.courses) {
        expect(
          courseInputSchema.safeParse({ ...course, sectionId: someUuid })
            .success,
        ).toBe(true);
        for (const lesson of course.lessons) {
          expect(
            lessonInputSchema.safeParse({ ...lesson, courseId: someUuid })
              .success,
          ).toBe(true);
        }
      }
    }
  });

  it("hat in jedem Kurs eine veröffentlichte Probelektion", () => {
    for (const section of seedSections) {
      for (const course of section.courses) {
        expect(course.lessons.some((l) => l.published && l.freePreview)).toBe(
          true,
        );
      }
    }
  });

  it("alte Starttexte (previousContent) sind nie die aktuelle Fassung", () => {
    for (const section of seedSections) {
      for (const course of section.courses) {
        for (const lesson of course.lessons) {
          expect(lesson.previousContent ?? [], lesson.slug).not.toContain(
            lesson.content,
          );
        }
      }
    }
  });

  it("„Buchstaben an verschiedenen Stellen“ beginnt mit den Formen-Karten", () => {
    const lesson = seedSections
      .flatMap((section) => section.courses)
      .flatMap((course) => course.lessons)
      .find((l) => l.slug === "buchstaben-verbinden")!;
    const [intro] = lesson.content.split("## Die Grundregel");
    expect(intro).toContain("## Alle Buchstaben in ihren Stellungen");
    expect(intro).toContain("```buchstaben-formen\n```");
  });

  it("„Die kurzen Vokale: Einführung“ zeigt die Harakat-Tabelle mit Ton", () => {
    const lesson = seedSections
      .flatMap((section) => section.courses)
      .flatMap((course) => course.lessons)
      .find((l) => l.slug === "kurze-vokale")!;
    expect(lesson.content).toContain("```harakat-tabelle\n```");
  });

  it("Sukūn und Shadda: zuerst eine Lesetafel mit den Wörtern", () => {
    const lessons = seedSections
      .flatMap((section) => section.courses)
      .flatMap((course) => course.lessons);
    for (const [slug, title] of [
      ["sukun", "Lesetafel: Wörter mit Sukūn"],
      ["shadda", "Lesetafel: Wörter mit Shadda"],
    ] as const) {
      const lesson = lessons.find((l) => l.slug === slug)!;
      const first = exerciseInputSchema.parse(lesson.exercises?.[0]);
      expect(first.title, slug).toBe(title);
      if (first.type !== "READING_GRID") throw new Error("keine Lesetafel");
      expect(first.data.fixedOrder, slug).toBe(true);
      expect(first.data.cards.length, slug).toBeGreaterThanOrEqual(6);
      // Keine Wörter-Tabelle mehr im Text (ersetzt durch die Tafel).
      expect(contentBlockAudioTexts(lesson.content), slug).toEqual([]);
    }
  });

  it("Hamza & Co.: zu jeder Regel eine Lesetafel mit vier Wörtern", () => {
    const lesson = seedSections
      .flatMap((section) => section.courses)
      .flatMap((course) => course.lessons)
      .find((l) => l.slug === "besondere-buchstaben")!;
    expect(lesson.exercises?.map((e) => e.title)).toEqual([
      "Lesetafel: Hamza",
      "Lesetafel: Tā marbūṭa",
      "Lesetafel: Alif maqṣūra",
      "Lesetafel: Lām-Alif",
    ]);
    for (const exercise of lesson.exercises ?? []) {
      if (exercise.type !== "READING_GRID") throw new Error(exercise.title);
      expect(exercise.data.cards, exercise.title).toHaveLength(4);
      // Mit „Quiz“ der Tafel (kein hideQuiz), nur der Reihe nach.
      expect(exercise.data.hideQuiz ?? false).toBe(false);
      expect(exercise.data.fixedOrder).toBe(true);
    }
    expect(lesson.quiz?.questions.length).toBeGreaterThan(0);
  });

  it("hat nur gültige Beispiel-Quizze", () => {
    const all = seedSections.flatMap((s) =>
      s.courses.flatMap((c) =>
        c.lessons.flatMap((l) => (l.quiz ? [l.quiz] : [])),
      ),
    );
    expect(all.length).toBeGreaterThan(0);
    for (const quiz of all) {
      expect(quizInputSchema.safeParse(quiz).success).toBe(true);
    }
  });

  it("hat nur gültige Beispielübungen, je Lektion mit eindeutigem Titel", () => {
    const all = seedSections.flatMap((s) =>
      s.courses.flatMap((c) => c.lessons.flatMap((l) => l.exercises ?? [])),
    );
    expect(all.length).toBeGreaterThan(0);
    for (const exercise of all) {
      expect(exerciseInputSchema.safeParse(exercise).success).toBe(true);
    }
    for (const section of seedSections) {
      for (const course of section.courses) {
        for (const lesson of course.lessons) {
          expect(unique((lesson.exercises ?? []).map((e) => e.title))).toBe(
            true,
          );
        }
      }
    }
  });
});
