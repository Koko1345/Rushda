import "server-only";
import type { CurrentUser } from "@/server/auth/permissions";

// Alle Sichtbarkeits- und Bearbeitungsregeln für Inhalte – an genau einer Stelle
// (siehe Tabelle "Sichtbarkeit" in CLAUDE.md). Reine Funktionen ohne Datenbank:
// Die Services laden die Daten und fragen dann hier nach.
//
// `assignedCourseIds` = Kurse, denen der Nutzer als Lehrer zugewiesen ist
// (für alle anderen Rollen leer).

type CourseRef = { id: string; published: boolean };
type LessonRef = { published: boolean; freePreview: boolean };

export function isAdmin(actor: CurrentUser | null): boolean {
  return actor?.role === "ADMIN";
}

/** Darf der Nutzer die Inhalte (Lektionen) dieses Kurses bearbeiten? */
export function canEditCourseContent(
  actor: CurrentUser | null,
  courseId: string,
  assignedCourseIds: ReadonlySet<string>,
): boolean {
  if (isAdmin(actor)) {
    return true;
  }
  return actor?.role === "TEACHER" && assignedCourseIds.has(courseId);
}

/** Bereiche und Kurse anlegen, ändern, löschen, Lehrer zuweisen – nur ADMIN. */
export function canManageStructure(actor: CurrentUser | null): boolean {
  return isAdmin(actor);
}

/** Taucht der Kurs für diesen Nutzer überhaupt auf? */
export function canViewCourse(
  actor: CurrentUser | null,
  course: CourseRef,
  assignedCourseIds: ReadonlySet<string>,
): boolean {
  return (
    course.published ||
    canEditCourseContent(actor, course.id, assignedCourseIds)
  );
}

/** Taucht die Lektion (Titel) für diesen Nutzer auf? */
export function canViewLesson(
  actor: CurrentUser | null,
  course: CourseRef,
  lesson: LessonRef,
  assignedCourseIds: ReadonlySet<string>,
): boolean {
  if (!canViewCourse(actor, course, assignedCourseIds)) {
    return false;
  }
  return (
    lesson.published ||
    canEditCourseContent(actor, course.id, assignedCourseIds)
  );
}

/**
 * Darf der Nutzer den vollständigen Inhalt einer (sichtbaren) Lektion lesen?
 * Angemeldete ja, Besucher nur bei Probelektionen.
 */
export function canReadFullLesson(
  actor: CurrentUser | null,
  lesson: LessonRef,
): boolean {
  return actor !== null || lesson.freePreview;
}
