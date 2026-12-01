import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { canViewLesson } from "@/server/auth/content-access";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { courses, lessonNotes, lessons, sections } from "@/server/db/schema";
import { parseInput } from "@/server/errors";
import {
  getAssignedCourseIds,
  loadVisibleLessonById,
} from "@/server/services/catalog";
import {
  type LessonNote,
  type MyNote,
  noteInputSchema,
} from "@/shared/schemas/notes";

// Persönliche Notizen zu Lektionen. Streng privat: Die Nutzer-ID kommt immer
// aus der Session, nie aus der Eingabe – es gibt keinen Weg, fremde Notizen
// zu lesen (auch nicht für Admins). Nur für Lektionen, die man sehen darf.

const ownNote = (userId: string, lessonId: string) =>
  and(eq(lessonNotes.userId, userId), eq(lessonNotes.lessonId, lessonId));

export async function getLessonNote(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<LessonNote> {
  const user = requireUser(actor);
  const lesson = await loadVisibleLessonById(user, lessonId);
  const [row] = await db
    .select({ body: lessonNotes.body, updatedAt: lessonNotes.updatedAt })
    .from(lessonNotes)
    .where(ownNote(user.id, lesson.id));
  return row
    ? { body: row.body, updatedAt: row.updatedAt.toISOString() }
    : null;
}

/**
 * Speichert die Notiz (anlegen oder ersetzen – "Upsert"). Ein leerer Text
 * löscht sie: So bleibt keine leere Notiz in "Meine Notizen" stehen.
 */
export async function saveLessonNote(
  actor: CurrentUser | null,
  lessonId: string,
  input: unknown,
): Promise<LessonNote> {
  const user = requireUser(actor);
  const { body } = parseInput(noteInputSchema, input);
  const lesson = await loadVisibleLessonById(user, lessonId);
  if (body.trim() === "") {
    await db.delete(lessonNotes).where(ownNote(user.id, lesson.id));
    return null;
  }
  const now = new Date();
  await db
    .insert(lessonNotes)
    .values({ userId: user.id, lessonId: lesson.id, body, updatedAt: now })
    .onConflictDoUpdate({
      target: [lessonNotes.userId, lessonNotes.lessonId],
      set: { body, updatedAt: now },
    });
  return { body, updatedAt: now.toISOString() };
}

export async function deleteLessonNote(
  actor: CurrentUser | null,
  lessonId: string,
) {
  const user = requireUser(actor);
  const lesson = await loadVisibleLessonById(user, lessonId);
  await db.delete(lessonNotes).where(ownNote(user.id, lesson.id));
}

/** "Meine Notizen": nur zu Lektionen, die man (noch) sehen darf. */
export async function listMyNotes(
  actor: CurrentUser | null,
): Promise<MyNote[]> {
  const user = requireUser(actor);
  const rows = await db
    .select({
      body: lessonNotes.body,
      updatedAt: lessonNotes.updatedAt,
      lesson: {
        id: lessons.id,
        slug: lessons.slug,
        title: lessons.title,
        published: lessons.published,
        freePreview: lessons.freePreview,
      },
      course: {
        id: courses.id,
        slug: courses.slug,
        title: courses.title,
        published: courses.published,
      },
      section: { slug: sections.slug },
    })
    .from(lessonNotes)
    .innerJoin(lessons, eq(lessonNotes.lessonId, lessons.id))
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(eq(lessonNotes.userId, user.id))
    .orderBy(desc(lessonNotes.updatedAt));
  if (rows.length === 0) return [];
  const assigned = await getAssignedCourseIds(user);
  return rows
    .filter((row) => canViewLesson(user, row.course, row.lesson, assigned))
    .map((row) => ({
      body: row.body,
      updatedAt: row.updatedAt.toISOString(),
      lesson: {
        id: row.lesson.id,
        slug: row.lesson.slug,
        title: row.lesson.title,
      },
      course: { slug: row.course.slug, title: row.course.title },
      section: row.section,
    }));
}
