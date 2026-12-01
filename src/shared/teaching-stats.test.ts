import { describe, expect, it } from "vitest";
import {
  type AttemptForStats,
  latestQuizAverage,
  questionDifficulty,
  studentStats,
} from "@/shared/teaching-stats";

const q1 = {
  id: "q1",
  prompt: "Welches Zeichen ist Fatha?",
  options: [
    { id: "a", text: "ـَ" },
    { id: "b", text: "ـِ" },
    { id: "c", text: "ـُ" },
  ],
  correctOptionId: "a",
};
const q2 = {
  id: "q2",
  prompt: "Wie klingt Kasra?",
  options: [
    { id: "a", text: "a" },
    { id: "b", text: "i" },
  ],
  correctOptionId: "b",
};

function attempt(
  userId: string,
  answers: Record<string, string>,
  minutes: number,
  quizId = "quiz-1",
): AttemptForStats {
  const snapshot = [q1, q2];
  const score = snapshot.filter(
    (q) => answers[q.id] === q.correctOptionId,
  ).length;
  return {
    userId,
    quizId,
    answers,
    snapshot,
    score,
    total: snapshot.length,
    createdAt: new Date(Date.UTC(2026, 9, 9, 10, minutes)),
  };
}

describe("questionDifficulty", () => {
  it("zählt falsche Antworten, nennt die häufigste und sortiert nach Schwierigkeit", () => {
    const result = questionDifficulty([
      attempt("s1", { q1: "b", q2: "b" }, 1),
      attempt("s2", { q1: "b", q2: "b" }, 2),
      attempt("s3", { q1: "c", q2: "a" }, 3),
      attempt("s4", { q1: "a", q2: "b" }, 4),
    ]);
    expect(result[0]).toEqual({
      questionId: "q1",
      prompt: "Welches Zeichen ist Fatha?",
      answered: 4,
      wrong: 3,
      wrongPercent: 75,
      commonWrongAnswer: "ـِ",
    });
    expect(result[1]).toMatchObject({
      questionId: "q2",
      wrong: 1,
      wrongPercent: 25,
      commonWrongAnswer: "a",
    });
  });

  it("bewertet nach der Lösung im jeweiligen Versuch (Quiz später geändert)", () => {
    const old = attempt("s1", { q1: "b", q2: "b" }, 1);
    const changed = { ...old, snapshot: [{ ...q1, correctOptionId: "b" }, q2] };
    expect(
      questionDifficulty([changed]).every((question) => question.wrong === 0),
    ).toBe(true);
  });

  it("ohne Versuche: leere Liste", () => {
    expect(questionDifficulty([])).toEqual([]);
  });
});

describe("latestQuizAverage", () => {
  it("nimmt je Quiz nur den letzten Versuch", () => {
    expect(
      latestQuizAverage([
        attempt("s1", { q1: "b", q2: "a" }, 1), // 0 %
        attempt("s1", { q1: "a", q2: "b" }, 5), // 100 % (neuer)
        attempt("s1", { q1: "a", q2: "a" }, 3, "quiz-2"), // 50 %
      ]),
    ).toBe(75);
  });

  it("ohne Versuch: null", () => {
    expect(latestQuizAverage([])).toBeNull();
  });
});

describe("studentStats", () => {
  it("zählt nur veröffentlichte Lektionen und sortiert nach letzter Aktivität", () => {
    const day = (d: number) => new Date(Date.UTC(2026, 9, d));
    const rows = studentStats({
      publishedLessonIds: new Set(["l1", "l2", "l3", "l4"]),
      students: new Map([
        ["s1", "Amina"],
        ["s2", "Yusuf"],
      ]),
      progress: [
        { userId: "s1", lessonId: "l1", completedAt: day(1) },
        { userId: "s1", lessonId: "entwurf", completedAt: day(2) },
        { userId: "s2", lessonId: "l1", completedAt: day(5) },
        { userId: "s2", lessonId: "l2", completedAt: day(5) },
      ],
      attempts: [],
    });
    expect(rows.map((row) => row.name)).toEqual(["Yusuf", "Amina"]);
    expect(rows[1]).toMatchObject({
      completed: 1,
      total: 4,
      percent: 25,
      quizAverage: null,
    });
    expect(rows[0]).toMatchObject({ completed: 2, percent: 50 });
  });
});
