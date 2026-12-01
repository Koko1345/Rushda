import "server-only";
import { and, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { quizAttempts, quizzes } from "@/server/db/schema";
import { questionsWithoutAnswers, quizStats } from "@/shared/quiz-logic";
import {
  type QuizQuestion,
  quizQuestionSchema,
  type QuizStats,
  type ViewerQuiz,
} from "@/shared/schemas/quizzes";

// Quiz einer Lektion für die Anzeige – OHNE Lösungen. Ohne Rechteprüfung (wie
// material-urls.ts): NUR aufrufen, nachdem feststeht, dass der Nutzer die
// Lektion vollständig sehen darf (siehe getLesson in catalog.ts).

const questionsSchema = z.array(quizQuestionSchema);

/** Gespeicherte Fragen noch einmal prüfen; kaputte Daten → leere Liste + Log. */
export function parseStoredQuestions(
  quizId: string,
  value: unknown,
): QuizQuestion[] {
  const parsed = questionsSchema.safeParse(value);
  if (!parsed.success) {
    console.error(`Quiz ${quizId} hat ungültige Fragen`, parsed.error);
    return [];
  }
  return parsed.data;
}

/** Bestes/letztes Ergebnis eines Nutzers in einem Quiz (`null` = noch keins). */
export async function statsFor(
  userId: string,
  quizId: string,
): Promise<QuizStats | null> {
  const attempts = await db
    .select({ score: quizAttempts.score, total: quizAttempts.total })
    .from(quizAttempts)
    .where(
      and(eq(quizAttempts.quizId, quizId), eq(quizAttempts.userId, userId)),
    )
    .orderBy(desc(quizAttempts.createdAt));
  return quizStats(attempts);
}

export async function quizForLesson(
  lessonId: string,
  actor: CurrentUser | null,
): Promise<ViewerQuiz | null> {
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
  const questions = parseStoredQuestions(quiz.id, quiz.questions);
  if (questions.length === 0) {
    return null;
  }
  return {
    id: quiz.id,
    title: quiz.title,
    questions: questionsWithoutAnswers(questions),
    myStats: actor ? await statsFor(actor.id, quiz.id) : null,
  };
}

/** Gibt es ein Quiz? (für den Hinweis bei gesperrten Lektionen) */
export async function hasQuiz(lessonId: string): Promise<boolean> {
  const [row] = await db
    .select({ value: count() })
    .from(quizzes)
    .where(eq(quizzes.lessonId, lessonId));
  return (row?.value ?? 0) > 0;
}
