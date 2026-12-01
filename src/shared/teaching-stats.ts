// Reine Auswertungen für das Lehrer-Dashboard (ohne Datenbank) – gut testbar.

import type {
  QuestionDifficulty,
  StudentStats,
} from "@/shared/schemas/teaching";

type SnapshotQuestion = {
  id: string;
  prompt: string;
  options: readonly { id: string; text: string }[];
  correctOptionId: string;
};

export type AttemptForStats = {
  userId: string;
  quizId: string;
  answers: Readonly<Record<string, string>>;
  /** Die Fragen MIT Lösung zum Zeitpunkt der Abgabe. */
  snapshot: readonly SnapshotQuestion[];
  score: number;
  total: number;
  createdAt: Date;
};

const percentOf = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.round((part / whole) * 100);

/**
 * Wie schwer war jede Frage? Gezählt wird über alle Versuche; maßgeblich ist
 * die Lösung im jeweiligen Versuch (so bleiben ältere Versuche richtig, auch
 * wenn das Quiz später geändert wurde). Schwierigste zuerst.
 */
export function questionDifficulty(
  attempts: readonly AttemptForStats[],
): QuestionDifficulty[] {
  const byQuestion = new Map<
    string,
    {
      prompt: string;
      answered: number;
      wrong: number;
      wrongTexts: Map<string, number>;
    }
  >();
  for (const attempt of attempts) {
    for (const question of attempt.snapshot) {
      const chosen = attempt.answers[question.id];
      if (chosen === undefined) continue;
      const entry = byQuestion.get(question.id) ?? {
        prompt: question.prompt,
        answered: 0,
        wrong: 0,
        wrongTexts: new Map<string, number>(),
      };
      // Der Wortlaut des zuletzt übergebenen Versuchs gewinnt.
      entry.prompt = question.prompt;
      entry.answered++;
      if (chosen !== question.correctOptionId) {
        entry.wrong++;
        const text =
          question.options.find((option) => option.id === chosen)?.text ?? "?";
        entry.wrongTexts.set(text, (entry.wrongTexts.get(text) ?? 0) + 1);
      }
      byQuestion.set(question.id, entry);
    }
  }
  return [...byQuestion.entries()]
    .map(([questionId, entry]) => {
      let commonWrongAnswer: string | null = null;
      let most = 0;
      for (const [text, times] of entry.wrongTexts) {
        if (times > most) {
          most = times;
          commonWrongAnswer = text;
        }
      }
      return {
        questionId,
        prompt: entry.prompt,
        answered: entry.answered,
        wrong: entry.wrong,
        wrongPercent: percentOf(entry.wrong, entry.answered),
        commonWrongAnswer,
      };
    })
    .sort((a, b) => b.wrongPercent - a.wrongPercent || b.answered - a.answered);
}

/** Durchschnitt (in %) über den jeweils LETZTEN Versuch je Quiz. */
export function latestQuizAverage(
  attempts: readonly Pick<
    AttemptForStats,
    "quizId" | "score" | "total" | "createdAt"
  >[],
): number | null {
  const latest = new Map<
    string,
    { score: number; total: number; at: number }
  >();
  for (const attempt of attempts) {
    const at = attempt.createdAt.getTime();
    const current = latest.get(attempt.quizId);
    if (!current || at > current.at) {
      latest.set(attempt.quizId, {
        score: attempt.score,
        total: attempt.total,
        at,
      });
    }
  }
  if (latest.size === 0) return null;
  const percents = [...latest.values()].map((a) => percentOf(a.score, a.total));
  return Math.round(percents.reduce((sum, p) => sum + p, 0) / percents.length);
}

/**
 * Eine Zeile je Student: abgeschlossene veröffentlichte Lektionen, Anteil,
 * Quiz-Durchschnitt und letzte Aktivität. Sortiert: zuletzt aktiv zuerst.
 */
export function studentStats(input: {
  publishedLessonIds: ReadonlySet<string>;
  students: ReadonlyMap<string, string>;
  progress: readonly { userId: string; lessonId: string; completedAt: Date }[];
  attempts: readonly AttemptForStats[];
}): StudentStats[] {
  const total = input.publishedLessonIds.size;
  return [...input.students.entries()]
    .map(([id, name]) => {
      const own = input.progress.filter((row) => row.userId === id);
      const done = own.filter((row) =>
        input.publishedLessonIds.has(row.lessonId),
      );
      const mine = input.attempts.filter((attempt) => attempt.userId === id);
      const times = [
        ...own.map((row) => row.completedAt.getTime()),
        ...mine.map((attempt) => attempt.createdAt.getTime()),
      ];
      return {
        id,
        name,
        completed: done.length,
        total,
        percent: total === 0 ? 0 : Math.floor((done.length / total) * 100),
        quizAverage: latestQuizAverage(mine),
        lastActivityAt: new Date(Math.max(0, ...times)).toISOString(),
      };
    })
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}
