import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { canViewCourse, canViewLesson } from "@/server/auth/content-access";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { courses, lessonProgress, lessons, sections } from "@/server/db/schema";
import { parseInput } from "@/server/errors";
import { recordLearningSteps } from "@/server/services/activity";
import {
  getAssignedCourseIds,
  loadVisibleLessonById,
} from "@/server/services/catalog";
import { summarizeProgress } from "@/shared/quiz-logic";
import { type MyProgress, setCompletedSchema } from "@/shared/schemas/progress";

// Lernfortschritt: "Lektion abgeschlossen" setzen/entfernen und auswerten.
// Jeder Nutzer sieht und ändert NUR seinen eigenen Fortschritt – die Nutzer-ID
// kommt immer aus der Session, nie aus der Eingabe.

/**
 * Markiert eine Lektion als abgeschlossen (oder nimmt das zurück). Nur für
 * Angemeldete und nur für Lektionen, die sie sehen dürfen.
 */
export async function setLessonCompleted(
  actor: CurrentUser | null,
  lessonId: string,
  completed: unknown,
) {
  const user = requireUser(actor);
  const value = parseInput(setCompletedSchema, completed);
  const lesson = await loadVisibleLessonById(user, lessonId);
  if (value) {
    // ON CONFLICT DO NOTHING: Ein zweiter Klick (oder Doppelklick) ändert nichts
    // und ist kein Fehler – die Aktion ist "idempotent".
    const inserted = await db
      .insert(lessonProgress)
      .values({ userId: user.id, lessonId: lesson.id })
      .onConflictDoNothing()
      .returning({ lessonId: lessonProgress.lessonId });
    // Nur das erste Abschließen zählt als Lernschritt (nicht jeder Klick).
    if ((inserted?.length ?? 0) > 0) await recordLearningSteps(user.id);
  } else {
    await db
      .delete(lessonProgress)
      .where(
        and(
          eq(lessonProgress.userId, user.id),
          eq(lessonProgress.lessonId, lesson.id),
        ),
      );
  }
  return lesson;
}

/**
 * Alle Kurse, in denen der Nutzer schon etwas abgeschlossen hat – zuletzt
 * genutzte zuerst. Es zählen nur Lektionen, die er (noch) sehen kann.
 */
export async function getMyProgress(
  actor: CurrentUser | null,
): Promise<MyProgress> {
  const user = requireUser(actor);
  const done = await db
    .select({
      lessonId: lessonProgress.lessonId,
      completedAt: lessonProgress.completedAt,
      courseId: lessons.courseId,
    })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessonProgress.lessonId, lessons.id))
    .where(eq(lessonProgress.userId, user.id));
  if (done.length === 0) {
    return { courses: [] };
  }

  const courseIds = [...new Set(done.map((row) => row.courseId))];
  const assigned = await getAssignedCourseIds(user);
  const courseRows = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      published: courses.published,
      section: { slug: sections.slug, title: sections.title },
    })
    .from(courses)
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(inArray(courses.id, courseIds));
  const lessonRows = await db
    .select({
      id: lessons.id,
      courseId: lessons.courseId,
      slug: lessons.slug,
      title: lessons.title,
      published: lessons.published,
      freePreview: lessons.freePreview,
    })
    .from(lessons)
    .where(inArray(lessons.courseId, courseIds))
    .orderBy(asc(lessons.sortOrder), asc(lessons.title));

  const completedIds = new Set(done.map((row) => row.lessonId));
  const result = courseRows
    .filter((course) => canViewCourse(user, course, assigned))
    .map((course) => {
      const visible = lessonRows.filter(
        (lesson) =>
          lesson.courseId === course.id &&
          canViewLesson(user, course, lesson, assigned),
      );
      const summary = summarizeProgress(visible, completedIds);
      const lastActivity = Math.max(
        ...done
          .filter((row) => row.courseId === course.id)
          .map((row) => row.completedAt.getTime()),
      );
      return {
        ...summary,
        nextLesson: summary.nextLesson && {
          slug: summary.nextLesson.slug,
          title: summary.nextLesson.title,
        },
        course: { id: course.id, slug: course.slug, title: course.title },
        section: course.section,
        lastActivityAt: new Date(lastActivity).toISOString(),
      };
    })
    // Kurse, in denen kein sichtbares Häkchen mehr übrig ist, weglassen.
    .filter((course) => course.completed > 0)
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  return { courses: result };
}
