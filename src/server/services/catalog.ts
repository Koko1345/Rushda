import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import {
  canEditCourseContent,
  canReadFullLesson,
  canViewCourse,
  canViewLesson,
} from "@/server/auth/content-access";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  courses,
  courseTeachers,
  lessonProgress,
  lessons,
  sections,
} from "@/server/db/schema";
import { NotFoundError } from "@/server/errors";
import {
  countExercises,
  exercisesForLesson,
} from "@/server/services/exercise-content";
import { signedPronunciationUrls } from "@/server/services/pronunciation-urls";
import { hasQuiz, quizForLesson } from "@/server/services/quiz-content";
import {
  countMaterials,
  signedMaterialsForLesson,
} from "@/server/services/material-urls";
import type {
  CourseDetail,
  LessonDetail,
  SectionDetail,
  SectionSummary,
  SectionTree,
} from "@/shared/schemas/catalog";
import { contentBlockAudioTexts } from "@/shared/content-blocks";
import { summarizeProgress } from "@/shared/quiz-logic";
import { lessonTeaser } from "@/shared/teaser";

// Lesen von Bereichen, Kursen und Lektionen – für alle Besucher, gefiltert nach
// den Regeln in `content-access.ts`. Nicht Sichtbares wird wie "gibt es nicht"
// behandelt (NotFoundError), damit nichts über Entwürfe verraten wird.

/** Kurse, denen der Nutzer als Lehrer zugewiesen ist (sonst leer). */
export async function getAssignedCourseIds(
  actor: CurrentUser | null,
): Promise<Set<string>> {
  if (actor?.role !== "TEACHER") {
    return new Set();
  }
  const rows = await db
    .select({ courseId: courseTeachers.courseId })
    .from(courseTeachers)
    .where(eq(courseTeachers.userId, actor.id));
  return new Set(rows.map((row) => row.courseId));
}

// Übergeordneter Bereich (Arabisch → Lesen) – per LEFT JOIN auf dieselbe Tabelle.
const parentSection = alias(sections, "parent_section");
const parentRef = { slug: parentSection.slug, title: parentSection.title };

/** Zahl der für den Nutzer sichtbaren Kurse je Bereich. */
async function visibleCourseCounts(
  actor: CurrentUser | null,
  assigned: Set<string>,
  sectionIds?: string[],
): Promise<Map<string, number>> {
  if (sectionIds?.length === 0) return new Map();
  const courseRows = await db
    .select({
      id: courses.id,
      sectionId: courses.sectionId,
      published: courses.published,
    })
    .from(courses)
    .where(sectionIds ? inArray(courses.sectionId, sectionIds) : undefined);
  const counts = new Map<string, number>();
  for (const course of courseRows) {
    if (canViewCourse(actor, course, assigned)) {
      counts.set(course.sectionId, (counts.get(course.sectionId) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Alle Bereiche mit mindestens einem sichtbaren Kurs (flach, auch
 * Unterbereiche). Mit `topLevel` (Startseite) nur die obersten Bereiche – auch
 * die ohne sichtbaren Kurs: Hat ein solcher Unterbereiche, führt die Karte zu
 * ihnen, sonst zeigt die Oberfläche „Bald verfügbar“ (ohne Link, die
 * Bereichsseite bleibt 404).
 */
export async function listSections(
  actor: CurrentUser | null,
  { topLevel = false }: { topLevel?: boolean } = {},
): Promise<SectionSummary[]> {
  const assigned = await getAssignedCourseIds(actor);
  const sectionRows = await db
    .select({
      id: sections.id,
      slug: sections.slug,
      title: sections.title,
      titleAr: sections.titleAr,
      description: sections.description,
      parentId: sections.parentId,
      parent: parentRef,
    })
    .from(sections)
    .leftJoin(parentSection, eq(sections.parentId, parentSection.id))
    .orderBy(asc(sections.sortOrder), asc(sections.title));
  const counts = await visibleCourseCounts(actor, assigned);

  return sectionRows
    .filter((section) =>
      topLevel ? section.parentId === null : (counts.get(section.id) ?? 0) > 0,
    )
    .map((section) => ({
      id: section.id,
      slug: section.slug,
      title: section.title,
      titleAr: section.titleAr,
      description: section.description,
      parent: section.parent ?? null,
      courseCount: counts.get(section.id) ?? 0,
      subsectionTitles: sectionRows
        .filter((child) => child.parentId === section.id)
        .map((child) => child.title),
    }));
}

/** Unterbereiche eines Bereichs (nur eine Ebene) – auch die ohne sichtbaren Kurs. */
async function listSubsections(
  actor: CurrentUser | null,
  assigned: Set<string>,
  parent: { id: string; slug: string; title: string },
): Promise<SectionSummary[]> {
  const rows = await db
    .select({
      id: sections.id,
      slug: sections.slug,
      title: sections.title,
      titleAr: sections.titleAr,
      description: sections.description,
    })
    .from(sections)
    .where(eq(sections.parentId, parent.id))
    .orderBy(asc(sections.sortOrder), asc(sections.title));
  const counts = await visibleCourseCounts(
    actor,
    assigned,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({
    ...row,
    parent: { slug: parent.slug, title: parent.title },
    courseCount: counts.get(row.id) ?? 0,
    subsectionTitles: [],
  }));
}

/**
 * Ein Bereich mit seinen sichtbaren Kursen und seinen Unterbereichen (auch
 * leeren – „Bald verfügbar“). 404, wenn er weder das eine noch das andere hat.
 */
export async function getSection(
  actor: CurrentUser | null,
  sectionSlug: string,
): Promise<SectionDetail> {
  const assigned = await getAssignedCourseIds(actor);
  const [found] = await db
    .select({
      id: sections.id,
      slug: sections.slug,
      title: sections.title,
      titleAr: sections.titleAr,
      description: sections.description,
      parent: parentRef,
    })
    .from(sections)
    .leftJoin(parentSection, eq(sections.parentId, parentSection.id))
    .where(eq(sections.slug, sectionSlug));
  if (!found) {
    throw new NotFoundError("Diesen Bereich gibt es nicht.");
  }
  const section = { ...found, parent: found.parent ?? null };

  const courseRows = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      description: courses.description,
      published: courses.published,
    })
    .from(courses)
    .where(eq(courses.sectionId, section.id))
    .orderBy(asc(courses.sortOrder), asc(courses.title));
  const visibleCourses = courseRows.filter((course) =>
    canViewCourse(actor, course, assigned),
  );
  const subsections = await listSubsections(actor, assigned, section);
  if (visibleCourses.length === 0 && subsections.length === 0) {
    throw new NotFoundError("Diesen Bereich gibt es nicht.");
  }

  const lessonRows =
    visibleCourses.length === 0
      ? []
      : await db
          .select({
            courseId: lessons.courseId,
            published: lessons.published,
            freePreview: lessons.freePreview,
          })
          .from(lessons)
          .where(
            inArray(
              lessons.courseId,
              visibleCourses.map((course) => course.id),
            ),
          );

  return {
    ...section,
    subsections,
    courses: visibleCourses.map((course) => ({
      ...course,
      lessonCount: lessonRows.filter(
        (lesson) =>
          lesson.courseId === course.id &&
          canViewLesson(actor, course, lesson, assigned),
      ).length,
    })),
  };
}

/**
 * Inhaltsbaum eines Bereichs: sichtbare Kurse mit ihren sichtbaren Lektionen
 * (nur Titel) und den eigenen Häkchen. Gleiche Regeln wie `getSection`/`getCourse`.
 */
export async function getSectionTree(
  actor: CurrentUser | null,
  sectionSlug: string,
): Promise<SectionTree> {
  const assigned = await getAssignedCourseIds(actor);
  const [section] = await db
    .select({
      id: sections.id,
      slug: sections.slug,
      title: sections.title,
      titleAr: sections.titleAr,
      parent: parentRef,
    })
    .from(sections)
    .leftJoin(parentSection, eq(sections.parentId, parentSection.id))
    .where(eq(sections.slug, sectionSlug));
  if (!section) {
    throw new NotFoundError("Diesen Bereich gibt es nicht.");
  }

  const courseRows = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      published: courses.published,
    })
    .from(courses)
    .where(eq(courses.sectionId, section.id))
    .orderBy(asc(courses.sortOrder), asc(courses.title));
  const visibleCourses = courseRows.filter((course) =>
    canViewCourse(actor, course, assigned),
  );
  if (visibleCourses.length === 0) {
    throw new NotFoundError("Diesen Bereich gibt es nicht.");
  }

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
    .where(
      inArray(
        lessons.courseId,
        visibleCourses.map((course) => course.id),
      ),
    )
    .orderBy(asc(lessons.sortOrder), asc(lessons.title));
  const byCourse = new Map(
    visibleCourses.map((course) => [
      course.id,
      lessonRows.filter(
        (lesson) =>
          lesson.courseId === course.id &&
          canViewLesson(actor, course, lesson, assigned),
      ),
    ]),
  );
  const completed = await completedLessonIds(
    actor,
    [...byCourse.values()].flat().map((lesson) => lesson.id),
  );

  return {
    slug: section.slug,
    title: section.title,
    titleAr: section.titleAr,
    parent: section.parent ?? null,
    courses: visibleCourses.map((course) => {
      const visible = byCourse.get(course.id) ?? [];
      return {
        ...course,
        lessons: visible.map((lesson) => ({
          id: lesson.id,
          slug: lesson.slug,
          title: lesson.title,
          published: lesson.published,
          freePreview: lesson.freePreview,
          completed: completed.has(lesson.id),
        })),
        progress: actor
          ? {
              completed: visible.filter((lesson) => completed.has(lesson.id))
                .length,
              total: visible.length,
            }
          : null,
      };
    }),
  };
}

// Kurs samt Bereich laden und Sichtbarkeit prüfen (für Kurs- und Lektionsseite).
async function loadVisibleCourse(
  actor: CurrentUser | null,
  sectionSlug: string,
  courseSlug: string,
) {
  const assigned = await getAssignedCourseIds(actor);
  const [row] = await db
    .select({
      course: {
        id: courses.id,
        slug: courses.slug,
        title: courses.title,
        description: courses.description,
        published: courses.published,
      },
      section: {
        slug: sections.slug,
        title: sections.title,
        titleAr: sections.titleAr,
      },
      parent: parentRef,
    })
    .from(courses)
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .leftJoin(parentSection, eq(sections.parentId, parentSection.id))
    .where(and(eq(sections.slug, sectionSlug), eq(courses.slug, courseSlug)));
  if (!row || !canViewCourse(actor, row.course, assigned)) {
    throw new NotFoundError("Diesen Kurs gibt es nicht.");
  }

  // Lektionsliste ohne Inhalt (der kann groß sein).
  const lessonRows = await db
    .select({
      id: lessons.id,
      slug: lessons.slug,
      title: lessons.title,
      summary: lessons.summary,
      published: lessons.published,
      freePreview: lessons.freePreview,
    })
    .from(lessons)
    .where(eq(lessons.courseId, row.course.id))
    .orderBy(asc(lessons.sortOrder), asc(lessons.title));
  const visibleLessons = lessonRows.filter((lesson) =>
    canViewLesson(actor, row.course, lesson, assigned),
  );

  return {
    course: row.course,
    section: { ...row.section, parent: row.parent ?? null },
    lessons: visibleLessons,
    canEdit: canEditCourseContent(actor, row.course.id, assigned),
  };
}

export type VisibleLessonRef = {
  id: string;
  title: string;
  slug: string;
  published: boolean;
  freePreview: boolean;
  course: { id: string; slug: string; published: boolean };
  section: { slug: string };
};

/**
 * Lädt eine Lektion über ihre ID und prüft, ob der Nutzer sie sehen darf.
 * Unsichtbares (Entwurf, falscher Kurs, ungültige ID) → "gibt es nicht".
 */
export async function loadVisibleLessonById(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<VisibleLessonRef> {
  const notFound = new NotFoundError("Diese Lektion gibt es nicht.");
  if (!z.uuid().safeParse(lessonId).success) {
    throw notFound;
  }
  const [row] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      slug: lessons.slug,
      published: lessons.published,
      freePreview: lessons.freePreview,
      course: {
        id: courses.id,
        slug: courses.slug,
        published: courses.published,
      },
      section: { slug: sections.slug },
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(eq(lessons.id, lessonId));
  const assigned = await getAssignedCourseIds(actor);
  if (!row || !canViewLesson(actor, row.course, row, assigned)) {
    throw notFound;
  }
  return row;
}

/** Welche dieser Lektionen hat der Nutzer abgeschlossen? (Besucher: keine) */
export async function completedLessonIds(
  actor: CurrentUser | null,
  lessonIds: string[],
): Promise<Set<string>> {
  if (!actor || lessonIds.length === 0) {
    return new Set();
  }
  const rows = await db
    .select({ lessonId: lessonProgress.lessonId })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, actor.id),
        inArray(lessonProgress.lessonId, lessonIds),
      ),
    );
  return new Set(rows.map((row) => row.lessonId));
}

/** Ein Kurs mit seinen sichtbaren Lektionen (nur Titel). */
export async function getCourse(
  actor: CurrentUser | null,
  sectionSlug: string,
  courseSlug: string,
): Promise<CourseDetail> {
  const { course, section, lessons, canEdit } = await loadVisibleCourse(
    actor,
    sectionSlug,
    courseSlug,
  );
  const completed = await completedLessonIds(
    actor,
    lessons.map((lesson) => lesson.id),
  );
  return {
    ...course,
    section,
    lessons: lessons.map((lesson) => ({
      ...lesson,
      completed: completed.has(lesson.id),
    })),
    progress: actor ? summarizeProgress(lessons, completed) : null,
    canEdit,
  };
}

/**
 * Eine Lektion. Besucher ohne Anmeldung bekommen bei Nicht-Probelektionen nur
 * den Anfang (`isTeaser: true`) – der volle Text verlässt den Server dann nicht.
 */
export async function getLesson(
  actor: CurrentUser | null,
  sectionSlug: string,
  courseSlug: string,
  lessonSlug: string,
): Promise<LessonDetail> {
  const course = await loadVisibleCourse(actor, sectionSlug, courseSlug);
  const index = course.lessons.findIndex(
    (lesson) => lesson.slug === lessonSlug,
  );
  const lesson = course.lessons[index];
  if (!lesson) {
    throw new NotFoundError("Diese Lektion gibt es nicht.");
  }

  const [row] = await db
    .select({ content: lessons.content, goal: lessons.goal })
    .from(lessons)
    .where(eq(lessons.id, lesson.id));
  const fullContent = row?.content ?? "";
  const full = canReadFullLesson(actor, lesson);
  // Dateien (mit signierten URLs) nur bei vollem Zugriff – sonst nur die Anzahl.
  // Unabhängige Abfragen gleichzeitig statt nacheinander (spart Wartezeit).
  type Materials = [LessonDetail["materials"], number];
  type Exercises = [Pick<LessonDetail, "exercises" | "audio">, number];
  type Quiz = [LessonDetail["quiz"], boolean];
  const [
    [materials, hiddenMaterialCount],
    [{ exercises, audio }, hiddenExerciseCount],
    [quiz, hasHiddenQuiz],
    completed,
    blockAudio,
  ] = await Promise.all([
    full
      ? signedMaterialsForLesson(lesson.id).then((m): Materials => [m, 0])
      : countMaterials(lesson.id).then((n): Materials => [[], n]),
    full
      ? exercisesForLesson(lesson.id).then((e): Exercises => [e, 0])
      : countExercises(lesson.id).then((n): Exercises => [
          { exercises: [], audio: {} },
          n,
        ]),
    full
      ? quizForLesson(lesson.id, actor).then((q): Quiz => [q, false])
      : hasQuiz(lesson.id).then((h): Quiz => [null, h]),
    actor
      ? completedLessonIds(actor, [lesson.id]).then((ids) => ids.has(lesson.id))
      : Promise.resolve(null),
    // Aufnahmen für Blöcke im Text (z. B. ```harakat-tabelle```) – wie die
    // Übungen nur bei vollem Zugriff.
    full
      ? signedPronunciationUrls(contentBlockAudioTexts(fullContent))
      : Promise.resolve({}),
  ]);

  const link = (l: (typeof course.lessons)[number] | undefined) =>
    l ? { slug: l.slug, title: l.title } : null;

  return {
    ...lesson,
    content: full ? fullContent : lessonTeaser(fullContent),
    isTeaser: !full,
    goal: full ? (row?.goal ?? "") : "",
    completed,
    materials,
    hiddenMaterialCount,
    exercises,
    hiddenExerciseCount,
    audio: { ...blockAudio, ...audio },
    quiz,
    hasHiddenQuiz,
    course: {
      slug: course.course.slug,
      title: course.course.title,
      published: course.course.published,
    },
    section: course.section,
    previous: link(course.lessons[index - 1]),
    next: link(course.lessons[index + 1]),
    canEdit: course.canEdit,
  };
}
