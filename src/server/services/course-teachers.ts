import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { type CurrentUser, requireRole } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { courses, courseTeachers, users } from "@/server/db/schema";
import {
  NotFoundError,
  parseInput,
  requireId,
  ValidationError,
} from "@/server/errors";
import { teacherAssignmentSchema } from "@/shared/schemas/content";

// Welche Lehrer dürfen welchen Kurs bearbeiten – verwaltet nur der ADMIN.

const courseNotFound = "Dieses Level gibt es nicht.";

export type TeacherRef = { id: string; name: string; email: string };

async function requireCourse(courseId: string) {
  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.id, courseId));
  if (!course) {
    throw new NotFoundError(courseNotFound);
  }
}

/** Zugewiesene Lehrer eines Kurses und alle Lehrer, die man noch zuweisen kann. */
export async function getCourseTeachers(
  actor: CurrentUser | null,
  courseId: string,
): Promise<{ assigned: TeacherRef[]; available: TeacherRef[] }> {
  requireRole(actor, ["ADMIN"]);
  requireId(courseId, courseNotFound);
  const teacherColumns = { id: users.id, name: users.name, email: users.email };

  const assigned = await db
    .select(teacherColumns)
    .from(courseTeachers)
    .innerJoin(users, eq(courseTeachers.userId, users.id))
    .where(eq(courseTeachers.courseId, courseId))
    .orderBy(asc(users.name));
  const allTeachers = await db
    .select(teacherColumns)
    .from(users)
    .where(eq(users.role, "TEACHER"))
    .orderBy(asc(users.name));

  const assignedIds = new Set(assigned.map((teacher) => teacher.id));
  return {
    assigned,
    available: allTeachers.filter((teacher) => !assignedIds.has(teacher.id)),
  };
}

/** Weist einem Kurs einen Lehrer zu. Der Nutzer muss die Rolle TEACHER haben. */
export async function assignTeacher(
  actor: CurrentUser | null,
  courseId: string,
  input: unknown,
) {
  requireRole(actor, ["ADMIN"]);
  requireId(courseId, courseNotFound);
  const { userId } = parseInput(teacherAssignmentSchema, input);
  await requireCourse(courseId);

  const [user] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId));
  if (user?.role !== "TEACHER") {
    throw new ValidationError({
      userId: [
        "Nur Nutzer mit der Rolle Lehrer können zugewiesen werden. Ernenne sie zuerst unter „Nutzer“.",
      ],
    });
  }

  // Schon zugewiesen? Dann passiert einfach nichts (der Primärschlüssel verhindert Doppelte).
  await db
    .insert(courseTeachers)
    .values({ courseId, userId })
    .onConflictDoNothing();
}

/** Entfernt die Zuweisung eines Lehrers zu einem Kurs. */
export async function unassignTeacher(
  actor: CurrentUser | null,
  courseId: string,
  input: unknown,
) {
  requireRole(actor, ["ADMIN"]);
  requireId(courseId, courseNotFound);
  const { userId } = parseInput(teacherAssignmentSchema, input);
  await db
    .delete(courseTeachers)
    .where(
      and(
        eq(courseTeachers.courseId, courseId),
        eq(courseTeachers.userId, userId),
      ),
    );
}
