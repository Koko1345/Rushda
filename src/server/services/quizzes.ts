import "server-only";
import { count, desc, eq } from "drizzle-orm";
import { canViewLesson } from "@/server/auth/content-access";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  courses,
  lessons,
  quizAttempts,
  quizzes,
  sections,
} from "@/server/db/schema";
import {
  ForbiddenError,
  NotFoundError,
  parseInput,
  parseInputWithPaths,
  requireId,
  ValidationError,
} from "@/server/errors";
import {
  getAssignedCourseIds,
  loadVisibleLessonById,
} from "@/server/services/catalog";
import { requireLessonEditor } from "@/server/services/lessons";
import { parseStoredQuestions, statsFor } from "@/server/services/quiz-content";
import { gradeQuiz, quizStats } from "@/shared/quiz-logic";
import {
  type MyQuizResult,
  type QuizData,
  quizInputSchema,
  type QuizResult,
  quizSubmissionSchema,
} from "@/shared/schemas/quizzes";
import { recordLearningSteps } from "@/server/services/activity";
import { addQuizMistakes } from "@/server/services/review";

// Quizze: höchstens eins je Lektion. Bearbeiten wie Lektionen (ADMIN, zugewiesene
// Lehrer). Löschen: ohne Ergebnisse auch Lehrer, mit Ergebnissen nur ADMIN
// (so freigegeben). Bewertet wird AUSSCHLIESSLICH hier auf dem Server.

const quizNotFound = "Dieses Quiz gibt es nicht.";

const pathLabels: Record<string, string> = {
  questions: "Frage",
  options: "Antwort",
  prompt: "Fragetext",
  text: "Text",
  correctOptionId: "richtige Antwort",
  explanation: "Erklärung",
};
const listKeys = new Set(["questions", "options"]);

function parseQuizInput(input: unknown): QuizData {
  return parseInputWithPaths(quizInputSchema, input, {
    labels: pathLabels,
    listKeys,
    topLevelKeys: ["title"],
    restKey: "questions",
  });
}

// ── Verwaltung ───────────────────────────────────────────────────────────

export type EditorQuiz = QuizData & { id: string; attemptCount: number };

/** Das Quiz einer Lektion zum Bearbeiten (mit Lösungen) – oder `null`. */
export async function getQuizForEditor(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<EditorQuiz | null> {
  await requireLessonEditor(actor, lessonId);
  const [quiz] = await db
    .select({
      id: quizzes.id,
      title: quizzes.title,
      questions: quizzes.questions,
    })
    .from(quizzes)
    .where(eq(quizzes.lessonId, lessonId));
  if (!quiz) {
    return null;
  }
  return {
    id: quiz.id,
    title: quiz.title,
    questions: parseStoredQuestions(quiz.id, quiz.questions),
    attemptCount: await countAttempts(quiz.id),
  };
}

async function countAttempts(quizId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(quizAttempts)
    .where(eq(quizAttempts.quizId, quizId));
  return row?.value ?? 0;
}

/**
 * Legt das Quiz einer Lektion an oder ersetzt es (eins je Lektion). Bisherige
 * Versuche bleiben – sie haben ihre eigene Kopie der Fragen (`snapshot`).
 */
export async function saveQuiz(
  actor: CurrentUser | null,
  lessonId: string,
  input: unknown,
): Promise<{ id: string }> {
  requireUser(actor);
  await requireLessonEditor(actor, lessonId);
  const data = parseQuizInput(input);
  // INSERT … ON CONFLICT (lesson_id) DO UPDATE: "Upsert" in einer Anweisung.
  const [saved] = await db
    .insert(quizzes)
    .values({ lessonId, title: data.title, questions: data.questions })
    .onConflictDoUpdate({
      target: quizzes.lessonId,
      set: { title: data.title, questions: data.questions },
    })
    .returning({ id: quizzes.id });
  return saved!;
}

export async function deleteQuiz(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<{ deletedAttempts: number }> {
  const user = requireUser(actor);
  await requireLessonEditor(user, lessonId);
  const [quiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(eq(quizzes.lessonId, lessonId));
  if (!quiz) {
    throw new NotFoundError(quizNotFound);
  }
  const attempts = await countAttempts(quiz.id);
  if (attempts > 0 && user.role !== "ADMIN") {
    throw new ForbiddenError(
      "Für dieses Quiz gibt es schon Ergebnisse. Löschen kann es nur ein Administrator.",
    );
  }
  // Die Versuche verschwinden per ON DELETE CASCADE mit.
  await db.delete(quizzes).where(eq(quizzes.id, quiz.id));
  return { deletedAttempts: attempts };
}

// ── Abgeben ──────────────────────────────────────────────────────────────

/**
 * Bewertet eine Abgabe, speichert den Versuch und gibt die Auswertung MIT
 * Lösungen zurück. Nur angemeldet und nur für sichtbare Lektionen.
 */
export async function submitQuizAttempt(
  actor: CurrentUser | null,
  quizId: string,
  input: unknown,
): Promise<QuizResult> {
  const user = requireUser(actor);
  requireId(quizId, quizNotFound);
  const [quiz] = await db
    .select({
      id: quizzes.id,
      lessonId: quizzes.lessonId,
      questions: quizzes.questions,
    })
    .from(quizzes)
    .where(eq(quizzes.id, quizId));
  if (!quiz) {
    throw new NotFoundError(quizNotFound);
  }
  try {
    await loadVisibleLessonById(user, quiz.lessonId);
  } catch (error) {
    throw error instanceof NotFoundError
      ? new NotFoundError(quizNotFound)
      : error;
  }

  const { answers } = parseInput(quizSubmissionSchema, input);
  const questions = parseStoredQuestions(quiz.id, quiz.questions);
  const graded = gradeQuiz(questions, answers);
  if (!graded) {
    throw new ValidationError(
      { answers: ["Bitte beantworte alle Fragen."] },
      "Bitte beantworte alle Fragen. (Wurde das Quiz inzwischen geändert? Dann lade die Seite neu.)",
    );
  }
  const [attempt] = await db
    .insert(quizAttempts)
    .values({
      quizId: quiz.id,
      userId: user.id,
      answers,
      snapshot: questions,
      score: graded.score,
      total: graded.total,
    })
    .returning({ id: quizAttempts.id });
  await recordLearningSteps(user.id);
  // Falsch beantwortete Fragen kommen als Karten in die Wiederholung.
  await addQuizMistakes(
    user.id,
    quiz.id,
    graded.questions.filter((q) => !q.correct).map((q) => q.id),
  );
  return {
    attemptId: attempt!.id,
    ...graded,
    stats: (await statsFor(user.id, quiz.id))!,
  };
}

// ── Eigene Ergebnisse ────────────────────────────────────────────────────

/** Alle Quizze, die der Nutzer gemacht hat – zuletzt gemachte zuerst. */
export async function listMyQuizResults(
  actor: CurrentUser | null,
): Promise<MyQuizResult[]> {
  const user = requireUser(actor);
  const rows = await db
    .select({
      quizId: quizzes.id,
      title: quizzes.title,
      score: quizAttempts.score,
      total: quizAttempts.total,
      createdAt: quizAttempts.createdAt,
      lesson: {
        title: lessons.title,
        slug: lessons.slug,
        published: lessons.published,
        freePreview: lessons.freePreview,
      },
      course: {
        id: courses.id,
        slug: courses.slug,
        published: courses.published,
      },
      sectionSlug: sections.slug,
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .innerJoin(lessons, eq(quizzes.lessonId, lessons.id))
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(eq(quizAttempts.userId, user.id))
    .orderBy(desc(quizAttempts.createdAt));

  const assigned = await getAssignedCourseIds(user);
  const byQuiz = new Map<string, typeof rows>();
  for (const row of rows) {
    // Ergebnisse zu inzwischen unsichtbaren Lektionen nicht anzeigen.
    if (!canViewLesson(user, row.course, row.lesson, assigned)) {
      continue;
    }
    byQuiz.set(row.quizId, [...(byQuiz.get(row.quizId) ?? []), row]);
  }
  return [...byQuiz.values()].map((attempts) => {
    const latest = attempts[0]!;
    return {
      quizId: latest.quizId,
      title: latest.title,
      lesson: {
        title: latest.lesson.title,
        href: `/bereiche/${latest.sectionSlug}/${latest.course.slug}/${latest.lesson.slug}`,
      },
      stats: quizStats(attempts)!,
      lastAttemptAt: latest.createdAt.toISOString(),
    };
  });
}
