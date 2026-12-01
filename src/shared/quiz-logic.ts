// Reine Logik für Quizze und Fortschritt (ohne Datenbank) – gut testbar.
// Bewertet wird NUR auf dem Server; die Funktion liegt in `shared`, damit
// Server und Tests dieselbe Regel benutzen.

import type { QuizQuestion, QuizStats } from "@/shared/schemas/quizzes";

export type GradedQuestion = {
  id: string;
  prompt: string;
  options: { id: string; text: string }[];
  chosenOptionId: string;
  correctOptionId: string;
  correct: boolean;
  explanation: string;
};

/**
 * Bewertet eine Abgabe. `null`, wenn sie nicht zu den Fragen passt (Frage
 * fehlt, unbekannte Frage oder Antwort) – dann wird nichts gespeichert.
 */
export function gradeQuiz(
  questions: readonly QuizQuestion[],
  answers: Readonly<Record<string, string>>,
): { score: number; total: number; questions: GradedQuestion[] } | null {
  const answered = Object.keys(answers);
  if (
    answered.length !== questions.length ||
    !questions.every((q) => Object.hasOwn(answers, q.id))
  ) {
    return null;
  }
  const graded: GradedQuestion[] = [];
  for (const question of questions) {
    const chosen = answers[question.id]!;
    if (!question.options.some((option) => option.id === chosen)) {
      return null;
    }
    graded.push({
      id: question.id,
      prompt: question.prompt,
      options: question.options.map(({ id, text }) => ({ id, text })),
      chosenOptionId: chosen,
      correctOptionId: question.correctOptionId,
      correct: chosen === question.correctOptionId,
      explanation: question.explanation,
    });
  }
  return {
    score: graded.filter((q) => q.correct).length,
    total: graded.length,
    questions: graded,
  };
}

/** Fragen ohne Lösung und Erklärung – so darf das Quiz zum Browser. */
export function questionsWithoutAnswers(questions: readonly QuizQuestion[]) {
  return questions.map(({ id, prompt, options }) => ({
    id,
    prompt,
    options: options.map((option) => ({ id: option.id, text: option.text })),
  }));
}

/**
 * Bestes und letztes Ergebnis aus allen Versuchen (neueste zuerst sortiert
 * übergeben). Verglichen wird der Anteil – falls sich die Fragenzahl geändert hat.
 */
export function quizStats(
  attemptsNewestFirst: readonly { score: number; total: number }[],
): QuizStats | null {
  const last = attemptsNewestFirst[0];
  if (!last) {
    return null;
  }
  const best = attemptsNewestFirst.reduce((a, b) =>
    b.score / b.total > a.score / a.total ? b : a,
  );
  return {
    attempts: attemptsNewestFirst.length,
    bestScore: best.score,
    lastScore: last.score,
    // Bezugsgröße: die Fragenzahl des besten Versuchs.
    total: best.total,
  };
}

// ── Fortschritt ──────────────────────────────────────────────────────────

export type ProgressLesson = { id: string; slug: string; title: string };

export type CourseProgressSummary = {
  completed: number;
  total: number;
  /** 0–100, ganzzahlig. */
  percent: number;
  /** Erste noch offene Lektion in Kursreihenfolge (`null`, wenn alles fertig). */
  nextLesson: ProgressLesson | null;
};

/**
 * Fortschritt in einem Kurs. `lessons` = die für den Nutzer sichtbaren
 * Lektionen in Kursreihenfolge; Häkchen an anderen Lektionen zählen nicht.
 */
export function summarizeProgress(
  lessons: readonly ProgressLesson[],
  completedIds: ReadonlySet<string>,
): CourseProgressSummary {
  const completed = lessons.filter((l) => completedIds.has(l.id)).length;
  const total = lessons.length;
  const next = lessons.find((l) => !completedIds.has(l.id));
  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.floor((completed / total) * 100),
    nextLesson: next
      ? { id: next.id, slug: next.slug, title: next.title }
      : null,
  };
}
