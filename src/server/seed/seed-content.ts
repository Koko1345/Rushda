import "server-only";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/server/db";
import {
  courses,
  exercises,
  lessons,
  quizzes,
  sections,
} from "@/server/db/schema";
import { quizInputSchema } from "@/shared/schemas/quizzes";
import { exerciseInputSchema } from "@/shared/schemas/exercises";
import { type SeedSection, seedSections } from "./data";
import { lessonGoals } from "./lesson-goals";
import { lessonSummaries } from "./lesson-summaries";

type Counts = {
  sections: number;
  courses: number;
  lessons: number;
  exercises: number;
  quizzes: number;
};

export type SeedResult = {
  created: Counts;
  skipped: Counts;
  /** Lektionen, deren unveränderter Starttext durch eine neue Fassung ersetzt wurde. */
  updatedLessons: number;
  /** Kurse, deren Lektionen neu sortiert wurden (weil neue dazukamen). */
  reorderedCourses: number;
};

/**
 * Legt die Startdaten an. Kann beliebig oft laufen: Was es (nach Slug) schon gibt,
 * wird übersprungen und NICHT überschrieben – Änderungen aus der Verwaltung
 * bleiben also erhalten. Alles in einer Transaktion: ganz oder gar nicht.
 */
export async function seedContent(
  data: SeedSection[] = seedSections,
): Promise<SeedResult> {
  const result: SeedResult = {
    created: { sections: 0, courses: 0, lessons: 0, exercises: 0, quizzes: 0 },
    skipped: { sections: 0, courses: 0, lessons: 0, exercises: 0, quizzes: 0 },
    updatedLessons: 0,
    reorderedCourses: 0,
  };

  await db.transaction(async (tx) => {
    const sectionIds = new Map<string, string>();
    for (const [sectionIndex, section] of data.entries()) {
      const parentId = section.parent ? sectionIds.get(section.parent) : null;
      if (parentId === undefined) {
        throw new Error(
          `Übergeordneter Bereich ${section.parent} muss vor ${section.slug} stehen.`,
        );
      }
      // INSERT … ON CONFLICT DO NOTHING RETURNING: liefert nur bei neu angelegten Zeilen etwas.
      const inserted = await tx
        .insert(sections)
        .values({
          slug: section.slug,
          title: section.title,
          titleAr: section.titleAr,
          description: section.description,
          sortOrder: sectionIndex,
          parentId,
        })
        .onConflictDoNothing({ target: sections.slug })
        .returning({ id: sections.id });
      result[inserted.length > 0 ? "created" : "skipped"].sections++;

      const [sectionRow] = await tx
        .select({ id: sections.id })
        .from(sections)
        .where(eq(sections.slug, section.slug));
      if (!sectionRow) {
        throw new Error(`Bereich ${section.slug} fehlt nach dem Anlegen.`);
      }
      sectionIds.set(section.slug, sectionRow.id);

      for (const [courseIndex, course] of section.courses.entries()) {
        const insertedCourse = await tx
          .insert(courses)
          .values({
            sectionId: sectionRow.id,
            slug: course.slug,
            title: course.title,
            description: course.description,
            published: course.published,
            sortOrder: courseIndex,
          })
          .onConflictDoNothing({ target: [courses.sectionId, courses.slug] })
          .returning({ id: courses.id });
        result[insertedCourse.length > 0 ? "created" : "skipped"].courses++;

        const [courseRow] = await tx
          .select({ id: courses.id })
          .from(courses)
          .where(
            and(
              eq(courses.sectionId, sectionRow.id),
              eq(courses.slug, course.slug),
            ),
          );
        if (!courseRow) {
          throw new Error(`Kurs ${course.slug} fehlt nach dem Anlegen.`);
        }

        let newLessonsInCourse = 0;
        for (const [lessonIndex, lesson] of course.lessons.entries()) {
          const key = `${section.slug}/${course.slug}/${lesson.slug}`;
          const summary = lessonSummaries[key] ?? "";
          const goal = lessonGoals[key] ?? "";
          const insertedLesson = await tx
            .insert(lessons)
            .values({
              courseId: courseRow.id,
              slug: lesson.slug,
              title: lesson.title,
              summary,
              goal,
              content: lesson.content,
              published: lesson.published,
              freePreview: lesson.freePreview,
              sortOrder: lessonIndex,
            })
            .onConflictDoNothing({ target: [lessons.courseId, lessons.slug] })
            .returning({ id: lessons.id });
          result[insertedLesson.length > 0 ? "created" : "skipped"].lessons++;
          if (insertedLesson.length > 0) newLessonsInCourse++;

          // Kurzbeschreibung nachtragen – NUR wenn das Feld noch leer ist.
          if (insertedLesson.length === 0 && summary) {
            await tx
              .update(lessons)
              .set({ summary })
              .where(
                and(
                  eq(lessons.courseId, courseRow.id),
                  eq(lessons.slug, lesson.slug),
                  eq(lessons.summary, ""),
                ),
              );
          }

          // Lernziel nachtragen – ebenfalls NUR wenn das Feld noch leer ist.
          if (insertedLesson.length === 0 && goal) {
            await tx
              .update(lessons)
              .set({ goal })
              .where(
                and(
                  eq(lessons.courseId, courseRow.id),
                  eq(lessons.slug, lesson.slug),
                  eq(lessons.goal, ""),
                ),
              );
          }

          // Neue Fassung eines Starttextes – NUR wenn der alte Text in der
          // Datenbank noch unverändert ist (sonst hat ihn ein Lehrer bearbeitet).
          if (insertedLesson.length === 0 && lesson.previousContent?.length) {
            const updated = await tx
              .update(lessons)
              .set({
                title: lesson.title,
                content: lesson.content,
                published: lesson.published,
              })
              .where(
                and(
                  eq(lessons.courseId, courseRow.id),
                  eq(lessons.slug, lesson.slug),
                  inArray(lessons.content, lesson.previousContent),
                  // Schon die neue Fassung → nichts tun (zählt nicht als „aktualisiert“).
                  ne(lessons.content, lesson.content),
                ),
              )
              .returning({ id: lessons.id });
            result.updatedLessons += updated.length;
          }

          if (!lesson.exercises?.length && !lesson.quiz) {
            continue;
          }
          const [lessonRow] = await tx
            .select({ id: lessons.id })
            .from(lessons)
            .where(
              and(
                eq(lessons.courseId, courseRow.id),
                eq(lessons.slug, lesson.slug),
              ),
            );
          // Quiz: Hat die Lektion schon eins, bleibt es unverändert.
          if (lesson.quiz) {
            const quiz = quizInputSchema.parse(lesson.quiz);
            const insertedQuiz = await tx
              .insert(quizzes)
              .values({ lessonId: lessonRow!.id, ...quiz })
              .onConflictDoNothing({ target: quizzes.lessonId })
              .returning({ id: quizzes.id });
            result[insertedQuiz.length > 0 ? "created" : "skipped"].quizzes++;
          }

          // Übungen: Was es (nach Titel) in der Lektion schon gibt, bleibt.
          const existing = await tx
            .select({ title: exercises.title })
            .from(exercises)
            .where(eq(exercises.lessonId, lessonRow!.id));
          const titles = new Set(existing.map((row) => row.title));
          for (const [exerciseIndex, input] of (
            lesson.exercises ?? []
          ).entries()) {
            if (titles.has(input.title)) {
              result.skipped.exercises++;
              continue;
            }
            // Dieselbe Prüfung wie bei Eingaben aus der Verwaltung.
            const exercise = exerciseInputSchema.parse(input);
            await tx.insert(exercises).values({
              lessonId: lessonRow!.id,
              title: exercise.title,
              type: exercise.type,
              data: exercise.data,
              sortOrder: existing.length + exerciseIndex,
            });
            result.created.exercises++;
          }
        }

        // Kamen in einem bestehenden Kurs neue Lektionen dazu, bekommen die
        // Lektionen aus den Startdaten deren Reihenfolge (einmalig – bei
        // späteren Läufen kommt nichts Neues dazu, also bleibt die Reihenfolge,
        // die ein Admin vielleicht geändert hat).
        if (insertedCourse.length === 0 && newLessonsInCourse > 0) {
          for (const [lessonIndex, lesson] of course.lessons.entries()) {
            await tx
              .update(lessons)
              .set({ sortOrder: lessonIndex })
              .where(
                and(
                  eq(lessons.courseId, courseRow.id),
                  eq(lessons.slug, lesson.slug),
                ),
              );
          }
          result.reorderedCourses++;
        }
      }
    }
  });

  return result;
}
