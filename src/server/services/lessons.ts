import "server-only";
import { and, asc, count, eq, inArray, max, ne } from "drizzle-orm";
import { canEditCourseContent } from "@/server/auth/content-access";
import {
  type CurrentUser,
  requireRole,
  requireUser,
} from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
} from "@/server/db/errors";
import {
  courses,
  exercises,
  flashcards,
  lessons,
  materials,
  quizzes,
  sections,
} from "@/server/db/schema";
import {
  ConflictError,
  NotFoundError,
  parseInput,
  requireId,
  ValidationError,
} from "@/server/errors";
import { getAssignedCourseIds } from "@/server/services/catalog";
import { resolveSlug } from "@/server/services/slugs";
import {
  lessonInputSchema,
  lessonMoveSchema,
  lessonUpdateSchema,
  publishSchema,
  reorderSchema,
} from "@/shared/schemas/content";

// Lektionen bearbeiten – ADMIN überall, TEACHER nur in zugewiesenen Kursen
// (CLAUDE.md). Löschen darf nur der ADMIN.
// Wer einen Kurs nicht bearbeiten darf, bekommt "gibt es nicht" – so erfährt
// ein Lehrer nichts über Entwürfe in fremden Kursen.

const courseNotFound = "Dieses Level gibt es nicht.";
const lessonNotFound = "Diese Lektion gibt es nicht.";

const slugTaken = () =>
  new ValidationError({
    slug: ["Dieser Slug ist in diesem Level schon vergeben."],
  });

/** Prüft, ob `actor` die Lektionen des Kurses bearbeiten darf. */
async function requireCourseEditor(
  actor: CurrentUser | null,
  courseId: string,
): Promise<CurrentUser> {
  const user = requireUser(actor);
  requireId(courseId, courseNotFound);
  const assigned = await getAssignedCourseIds(user);
  if (!canEditCourseContent(user, courseId, assigned)) {
    throw new NotFoundError(courseNotFound);
  }
  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.id, courseId));
  if (!course) {
    throw new NotFoundError(courseNotFound);
  }
  return user;
}

/** Lädt Kurs-ID einer Lektion und prüft die Bearbeitungsrechte. */
export async function requireLessonEditor(
  actor: CurrentUser | null,
  lessonId: string,
) {
  requireUser(actor);
  requireId(lessonId, lessonNotFound);
  const [lesson] = await db
    .select({ courseId: lessons.courseId, slug: lessons.slug })
    .from(lessons)
    .where(eq(lessons.id, lessonId));
  if (!lesson) {
    throw new NotFoundError(lessonNotFound);
  }
  try {
    await requireCourseEditor(actor, lesson.courseId);
  } catch (error) {
    // Auch hier nicht verraten, dass es die Lektion gibt.
    throw error instanceof NotFoundError
      ? new NotFoundError(lessonNotFound)
      : error;
  }
  return lesson;
}

// ── Lesen ────────────────────────────────────────────────────────────────

export type EditableCourse = {
  id: string;
  title: string;
  published: boolean;
  section: { title: string };
  lessonCount: number;
};

/** Kurse, deren Lektionen der Nutzer bearbeiten darf ("Meine Level"). */
export async function listEditableCourses(
  actor: CurrentUser | null,
): Promise<EditableCourse[]> {
  const user = requireRole(actor, ["ADMIN", "TEACHER"]);
  const assigned = await getAssignedCourseIds(user);
  if (user.role === "TEACHER" && assigned.size === 0) {
    return [];
  }
  const rows = await db
    .select({
      id: courses.id,
      title: courses.title,
      published: courses.published,
      section: { title: sections.title },
      lessonCount: count(lessons.id),
    })
    .from(courses)
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .leftJoin(lessons, eq(lessons.courseId, courses.id))
    .where(
      user.role === "TEACHER" ? inArray(courses.id, [...assigned]) : undefined,
    )
    .groupBy(courses.id, sections.id)
    .orderBy(
      asc(sections.sortOrder),
      asc(courses.sortOrder),
      asc(courses.title),
    );
  return rows;
}

export type EditorCourse = {
  id: string;
  title: string;
  slug: string;
  published: boolean;
  section: { id: string; slug: string; title: string };
  lessons: {
    id: string;
    title: string;
    slug: string;
    published: boolean;
    freePreview: boolean;
  }[];
  /** Admin: darf Kursdaten ändern und Lektionen löschen. */
  isAdmin: boolean;
};

export async function getCourseForEditor(
  actor: CurrentUser | null,
  courseId: string,
): Promise<EditorCourse> {
  const user = await requireCourseEditor(actor, courseId);
  const [course] = await db
    .select({
      id: courses.id,
      title: courses.title,
      slug: courses.slug,
      published: courses.published,
      section: { id: sections.id, slug: sections.slug, title: sections.title },
    })
    .from(courses)
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(eq(courses.id, courseId));
  if (!course) {
    throw new NotFoundError(courseNotFound);
  }
  const lessonRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      slug: lessons.slug,
      published: lessons.published,
      freePreview: lessons.freePreview,
    })
    .from(lessons)
    .where(eq(lessons.courseId, courseId))
    .orderBy(asc(lessons.sortOrder), asc(lessons.title));
  return { ...course, lessons: lessonRows, isAdmin: user.role === "ADMIN" };
}

export type EditorLesson = {
  id: string;
  courseId: string;
  title: string;
  slug: string;
  summary: string;
  goal: string;
  content: string;
  published: boolean;
  freePreview: boolean;
  course: { title: string; slug: string };
  section: { slug: string };
  isAdmin: boolean;
};

export async function getLessonForEditor(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<EditorLesson> {
  await requireLessonEditor(actor, lessonId);
  const [row] = await db
    .select({
      id: lessons.id,
      courseId: lessons.courseId,
      title: lessons.title,
      slug: lessons.slug,
      summary: lessons.summary,
      goal: lessons.goal,
      content: lessons.content,
      published: lessons.published,
      freePreview: lessons.freePreview,
      course: { title: courses.title, slug: courses.slug },
      section: { slug: sections.slug },
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(eq(lessons.id, lessonId));
  if (!row) {
    throw new NotFoundError(lessonNotFound);
  }
  return { ...row, isAdmin: actor?.role === "ADMIN" };
}

export type LessonMoveTarget = {
  id: string;
  title: string;
  /** Position im Bereich (1 = erstes Level), wie auf „Wähle dein Level“. */
  level: number;
  current: boolean;
};

/**
 * Level desselben Bereichs, in die der Nutzer die Lektion verschieben darf
 * (für die Auswahl im Editor) – samt dem aktuellen.
 */
export async function listLessonMoveTargets(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<LessonMoveTarget[]> {
  const lesson = await requireLessonEditor(actor, lessonId);
  const user = requireUser(actor);
  const assigned = await getAssignedCourseIds(user);
  const [own] = await db
    .select({ sectionId: courses.sectionId })
    .from(courses)
    .where(eq(courses.id, lesson.courseId));
  if (!own) {
    throw new NotFoundError(lessonNotFound);
  }
  const rows = await db
    .select({ id: courses.id, title: courses.title })
    .from(courses)
    .where(eq(courses.sectionId, own.sectionId))
    .orderBy(asc(courses.sortOrder), asc(courses.title));
  return rows
    .map((row, index) => ({
      ...row,
      level: index + 1,
      current: row.id === lesson.courseId,
    }))
    .filter(
      (row) => row.current || canEditCourseContent(user, row.id, assigned),
    );
}

// ── Schreiben ────────────────────────────────────────────────────────────

async function lessonSlugTaken(
  courseId: string,
  slug: string,
  exceptId?: string,
) {
  const conditions = [eq(lessons.courseId, courseId), eq(lessons.slug, slug)];
  if (exceptId) {
    conditions.push(ne(lessons.id, exceptId));
  }
  const rows = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(and(...conditions));
  return rows.length > 0;
}

/** Legt eine Lektion an – zunächst unveröffentlicht, am Ende des Kurses. */
export async function createLesson(actor: CurrentUser | null, input: unknown) {
  // Reihenfolge laut CLAUDE.md: erst Anmeldung, dann Eingaben, dann Kursrechte
  // (die Kurs-ID steckt in den Eingaben).
  requireUser(actor);
  const data = parseInput(lessonInputSchema, input);
  await requireCourseEditor(actor, data.courseId);
  const slug = await resolveSlug(data.slug, data.title, (s) =>
    lessonSlugTaken(data.courseId, s),
  );
  const [last] = await db
    .select({ value: max(lessons.sortOrder) })
    .from(lessons)
    .where(eq(lessons.courseId, data.courseId));
  try {
    const [created] = await db
      .insert(lessons)
      .values({
        ...data,
        slug,
        published: false,
        freePreview: false,
        sortOrder: (last?.value ?? -1) + 1,
      })
      .returning({ id: lessons.id });
    return created!;
  } catch (error) {
    throw pgErrorCode(error) === PG_UNIQUE_VIOLATION ? slugTaken() : error;
  }
}

export async function updateLesson(
  actor: CurrentUser | null,
  lessonId: string,
  input: unknown,
) {
  const { courseId } = await requireLessonEditor(actor, lessonId);
  const data = parseInput(lessonUpdateSchema, input);
  const slug = await resolveSlug(data.slug, data.title, (s) =>
    lessonSlugTaken(courseId, s, lessonId),
  );
  try {
    await db
      .update(lessons)
      .set({ ...data, slug })
      .where(eq(lessons.id, lessonId));
  } catch (error) {
    throw pgErrorCode(error) === PG_UNIQUE_VIOLATION ? slugTaken() : error;
  }
}

export async function setLessonPublished(
  actor: CurrentUser | null,
  lessonId: string,
  published: unknown,
) {
  await requireLessonEditor(actor, lessonId);
  const value = parseInput(publishSchema, published);
  await db
    .update(lessons)
    .set({ published: value })
    .where(eq(lessons.id, lessonId));
}

export async function setLessonFreePreview(
  actor: CurrentUser | null,
  lessonId: string,
  freePreview: unknown,
) {
  await requireLessonEditor(actor, lessonId);
  const value = parseInput(publishSchema, freePreview);
  await db
    .update(lessons)
    .set({ freePreview: value })
    .where(eq(lessons.id, lessonId));
}

/**
 * Verschiebt eine Lektion in ein anderes Level (= Kurs) DESSELBEN Bereichs –
 * ans Ende. Dateien, Übungen, Quiz, Karten, Fortschritt und Notizen hängen an
 * der Lektion und wandern mit. Rechte: ADMIN; ein Lehrer nur, wenn er dem
 * alten UND dem neuen Kurs zugewiesen ist.
 * Nur innerhalb eines Bereichs, weil Beiträge im Lern-Feed auf Lektionen
 * ihres Bereichs verweisen dürfen (posts.ts: „gehört zum Bereich“).
 * Ist der Slug im Ziel schon vergeben, wird „-2“, „-3“ … angehängt.
 */
export async function moveLesson(
  actor: CurrentUser | null,
  lessonId: string,
  input: unknown,
) {
  const lesson = await requireLessonEditor(actor, lessonId);
  const { courseId: targetId } = parseInput(lessonMoveSchema, input);
  if (targetId === lesson.courseId) {
    throw new ValidationError({
      courseId: ["Die Lektion ist schon in diesem Level."],
    });
  }
  await requireCourseEditor(actor, targetId);

  const rows = await db
    .select({ id: courses.id, sectionId: courses.sectionId })
    .from(courses)
    .where(inArray(courses.id, [lesson.courseId, targetId]));
  const sectionOf = new Map(rows.map((row) => [row.id, row.sectionId]));
  if (sectionOf.get(lesson.courseId) !== sectionOf.get(targetId)) {
    throw new ValidationError({
      courseId: [
        "Lektionen lassen sich nur innerhalb eines Bereichs verschieben.",
      ],
    });
  }

  const slug = await resolveSlug("", lesson.slug, (s) =>
    lessonSlugTaken(targetId, s, lessonId),
  );
  const [last] = await db
    .select({ value: max(lessons.sortOrder) })
    .from(lessons)
    .where(eq(lessons.courseId, targetId));
  try {
    await db
      .update(lessons)
      .set({ courseId: targetId, slug, sortOrder: (last?.value ?? -1) + 1 })
      .where(eq(lessons.id, lessonId));
  } catch (error) {
    // Hat jemand gleichzeitig denselben Slug im Ziel vergeben.
    if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
      throw new ConflictError("Bitte versuche es noch einmal.");
    }
    throw error;
  }
  return { courseId: targetId, slug };
}

/** Neue Reihenfolge der Lektionen eines Kurses (nach Drag-and-Drop). */
export async function reorderLessons(
  actor: CurrentUser | null,
  courseId: string,
  orderedIds: unknown,
) {
  await requireCourseEditor(actor, courseId);
  const ids = parseInput(reorderSchema, orderedIds);
  const existing = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.courseId, courseId));
  const known = new Set(existing.map((row) => row.id));
  if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
    throw new ConflictError(
      "Die Liste hat sich inzwischen geändert. Bitte lade die Seite neu.",
    );
  }
  await db.transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx
        .update(lessons)
        .set({ sortOrder: index })
        .where(and(eq(lessons.id, id), eq(lessons.courseId, courseId)));
    }
  });
}

/** Löscht eine Lektion – nur ADMIN (CLAUDE.md: Lehrer dürfen nicht löschen). */
export async function deleteLesson(
  actor: CurrentUser | null,
  lessonId: string,
) {
  requireRole(actor, ["ADMIN"]);
  requireId(lessonId, lessonNotFound);
  // Erst die Dateien löschen (die liegen auch im Speicher) – sonst blieben sie
  // dort verwaist zurück.
  const [usage] = await db
    .select({ value: count() })
    .from(materials)
    .where(eq(materials.lessonId, lessonId));
  if ((usage?.value ?? 0) > 0) {
    throw new ConflictError(
      "Die Lektion enthält noch Dateien. Lösche sie zuerst.",
    );
  }
  const [exerciseUsage] = await db
    .select({ value: count() })
    .from(exercises)
    .where(eq(exercises.lessonId, lessonId));
  if ((exerciseUsage?.value ?? 0) > 0) {
    throw new ConflictError(
      "Die Lektion enthält noch Übungen. Lösche sie zuerst.",
    );
  }
  const [quizUsage] = await db
    .select({ value: count() })
    .from(quizzes)
    .where(eq(quizzes.lessonId, lessonId));
  if ((quizUsage?.value ?? 0) > 0) {
    throw new ConflictError("Die Lektion hat noch ein Quiz. Lösche es zuerst.");
  }
  const [cardUsage] = await db
    .select({ value: count() })
    .from(flashcards)
    .where(eq(flashcards.lessonId, lessonId));
  if ((cardUsage?.value ?? 0) > 0) {
    throw new ConflictError(
      "Die Lektion hat noch Karteikarten. Lösche sie zuerst.",
    );
  }
  try {
    const [deleted] = await db
      .delete(lessons)
      .where(eq(lessons.id, lessonId))
      .returning({ courseId: lessons.courseId });
    if (!deleted) {
      throw new NotFoundError(lessonNotFound);
    }
    return deleted;
  } catch (error) {
    // Zweite Sicherung: ON DELETE RESTRICT in der Datenbank.
    if (pgErrorCode(error) === PG_FOREIGN_KEY_VIOLATION) {
      throw new ConflictError(
        "Die Lektion enthält noch Dateien, Übungen, Karteikarten oder ein Quiz.",
      );
    }
    throw error;
  }
}
