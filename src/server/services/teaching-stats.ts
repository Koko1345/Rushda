import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { canEditCourseContent } from "@/server/auth/content-access";
import { type CurrentUser, requireRole } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  courses,
  lessonProgress,
  lessons,
  quizAttempts,
  quizzes,
  sections,
  users,
} from "@/server/db/schema";
import { NotFoundError, requireId } from "@/server/errors";
import { getAssignedCourseIds } from "@/server/services/catalog";
import type { CourseDashboard } from "@/shared/schemas/teaching";
import {
  latestQuizAverage,
  questionDifficulty,
  studentStats,
} from "@/shared/teaching-stats";

// Lehrer-Dashboard: Fortschritt und Quiz-Auswertung eines Kurses.
// Nur ADMIN und die dem Kurs zugewiesenen Lehrer. Gezählt werden nur
// Studenten (Konten mit Rolle STUDENT) – Tests von Lehrern verfälschen nichts.

const courseNotFound = "Dieses Level gibt es nicht.";

/** So viele schwierigste Fragen je Quiz. */
const hardestCount = 5;

export async function getCourseDashboard(
  actor: CurrentUser | null,
  courseId: string,
): Promise<CourseDashboard> {
  const user = requireRole(actor, ["ADMIN", "TEACHER"]);
  requireId(courseId, courseNotFound);
  const assigned = await getAssignedCourseIds(user);
  // Fremde Kurse: wie "gibt es nicht" (verrät nichts).
  if (!canEditCourseContent(user, courseId, assigned)) {
    throw new NotFoundError(courseNotFound);
  }
  const [course] = await db
    .select({ id: courses.id, title: courses.title, section: sections.title })
    .from(courses)
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(eq(courses.id, courseId));
  if (!course) throw new NotFoundError(courseNotFound);

  const lessonRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      published: lessons.published,
    })
    .from(lessons)
    .where(eq(lessons.courseId, courseId))
    .orderBy(asc(lessons.sortOrder), asc(lessons.title));
  const lessonIds = lessonRows.map((lesson) => lesson.id);
  if (lessonIds.length === 0) {
    return { course, studentCount: 0, lessons: [], students: [], quizzes: [] };
  }

  const progress = await db
    .select({
      userId: lessonProgress.userId,
      name: users.name,
      lessonId: lessonProgress.lessonId,
      completedAt: lessonProgress.completedAt,
    })
    .from(lessonProgress)
    .innerJoin(users, eq(lessonProgress.userId, users.id))
    .where(
      and(
        inArray(lessonProgress.lessonId, lessonIds),
        eq(users.role, "STUDENT"),
      ),
    );

  const quizRows = await db
    .select({
      id: quizzes.id,
      title: quizzes.title,
      lessonId: quizzes.lessonId,
    })
    .from(quizzes)
    .where(inArray(quizzes.lessonId, lessonIds));
  const quizIds = quizRows.map((quiz) => quiz.id);
  const attempts =
    quizIds.length === 0
      ? []
      : await db
          .select({
            userId: quizAttempts.userId,
            name: users.name,
            quizId: quizAttempts.quizId,
            answers: quizAttempts.answers,
            snapshot: quizAttempts.snapshot,
            score: quizAttempts.score,
            total: quizAttempts.total,
            createdAt: quizAttempts.createdAt,
          })
          .from(quizAttempts)
          .innerJoin(users, eq(quizAttempts.userId, users.id))
          .where(
            and(
              inArray(quizAttempts.quizId, quizIds),
              eq(users.role, "STUDENT"),
            ),
          )
          // Älteste zuerst: Der Wortlaut der neuesten Version gewinnt.
          .orderBy(asc(quizAttempts.createdAt));

  // Alle Studenten, die im Kurs etwas getan haben.
  const students = new Map<string, string>();
  for (const row of [...progress, ...attempts]) {
    students.set(row.userId, row.name);
  }
  const lessonTitle = new Map(lessonRows.map((l) => [l.id, l.title]));

  return {
    course,
    studentCount: students.size,
    lessons: lessonRows.map((lesson) => ({
      ...lesson,
      completedCount: progress.filter((row) => row.lessonId === lesson.id)
        .length,
    })),
    students: studentStats({
      publishedLessonIds: new Set(
        lessonRows.filter((l) => l.published).map((l) => l.id),
      ),
      students,
      progress,
      attempts,
    }),
    quizzes: quizRows.map((quiz) => {
      const own = attempts.filter((attempt) => attempt.quizId === quiz.id);
      const perStudent = new Set(own.map((attempt) => attempt.userId));
      // Durchschnitt: letzter Versuch je Student.
      const averages = [...perStudent]
        .map((id) =>
          latestQuizAverage(own.filter((attempt) => attempt.userId === id)),
        )
        .filter((value): value is number => value !== null);
      return {
        id: quiz.id,
        title: quiz.title,
        lessonTitle: lessonTitle.get(quiz.lessonId) ?? "",
        attemptCount: own.length,
        studentCount: perStudent.size,
        averagePercent:
          averages.length === 0
            ? null
            : Math.round(
                averages.reduce((sum, value) => sum + value, 0) /
                  averages.length,
              ),
        hardest: questionDifficulty(own).slice(0, hardestCount),
      };
    }),
  };
}
