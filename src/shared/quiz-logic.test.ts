import { describe, expect, it } from "vitest";
import {
  gradeQuiz,
  questionsWithoutAnswers,
  quizStats,
  summarizeProgress,
} from "@/shared/quiz-logic";
import { quizInputSchema, type QuizQuestion } from "@/shared/schemas/quizzes";

const questions: QuizQuestion[] = [
  {
    id: "q1",
    prompt: "Welcher Buchstabe ist ب?",
    options: [
      { id: "a", text: "Bā" },
      { id: "b", text: "Tā" },
    ],
    correctOptionId: "a",
    explanation: "Ein Punkt unten.",
  },
  {
    id: "q2",
    prompt: "Wie liest man بِ?",
    options: [
      { id: "a", text: "ba" },
      { id: "b", text: "bi" },
      { id: "c", text: "bu" },
    ],
    correctOptionId: "b",
    explanation: "",
  },
];

describe("gradeQuiz", () => {
  it("zählt richtige Antworten und liefert die Lösungen mit", () => {
    const result = gradeQuiz(questions, { q1: "a", q2: "c" });
    expect(result?.score).toBe(1);
    expect(result?.total).toBe(2);
    expect(result?.questions[1]).toMatchObject({
      chosenOptionId: "c",
      correctOptionId: "b",
      correct: false,
    });
  });

  it.each([
    ["eine Frage fehlt", { q1: "a" }],
    ["unbekannte Frage", { q1: "a", q2: "b", q3: "a" }],
    ["unbekannte Antwort", { q1: "a", q2: "z" }],
    ["Frage ersetzt durch andere", { q1: "a", x: "b" }],
  ])("lehnt ab: %s", (_label, answers) => {
    expect(gradeQuiz(questions, answers)).toBeNull();
  });
});

describe("questionsWithoutAnswers", () => {
  it("enthält weder Lösung noch Erklärung", () => {
    const json = JSON.stringify(questionsWithoutAnswers(questions));
    expect(json).not.toContain("correctOptionId");
    expect(json).not.toContain("Ein Punkt unten");
    expect(json).toContain("Welcher Buchstabe");
  });
});

describe("quizStats", () => {
  it("findet bestes und letztes Ergebnis", () => {
    expect(
      quizStats([
        { score: 2, total: 5 },
        { score: 4, total: 5 },
        { score: 1, total: 5 },
      ]),
    ).toEqual({ attempts: 3, bestScore: 4, lastScore: 2, total: 5 });
  });

  it("gibt ohne Versuche null zurück", () => {
    expect(quizStats([])).toBeNull();
  });
});

describe("Schema", () => {
  it("verlangt, dass die richtige Antwort existiert", () => {
    const result = quizInputSchema.safeParse({
      title: "Quiz",
      questions: [{ ...questions[0], correctOptionId: "x" }],
    });
    expect(result.success).toBe(false);
  });

  it("lehnt gleiche Antworttexte ab", () => {
    const result = quizInputSchema.safeParse({
      title: "Quiz",
      questions: [
        {
          ...questions[0],
          options: [
            { id: "a", text: "Bā" },
            { id: "b", text: "Bā" },
          ],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("summarizeProgress", () => {
  const lessons = ["l1", "l2", "l3"].map((id) => ({
    id,
    slug: id,
    title: id,
  }));

  it("rechnet Anteil und nächste offene Lektion", () => {
    expect(summarizeProgress(lessons, new Set(["l1", "l3"]))).toEqual({
      completed: 2,
      total: 3,
      percent: 66,
      nextLesson: lessons[1],
    });
  });

  it("zählt Häkchen an nicht (mehr) sichtbaren Lektionen nicht mit", () => {
    expect(
      summarizeProgress(lessons, new Set(["l1", "geloescht"])).completed,
    ).toBe(1);
  });

  it("meldet einen fertigen Kurs ohne nächste Lektion", () => {
    expect(
      summarizeProgress(lessons, new Set(["l1", "l2", "l3"])),
    ).toMatchObject({ percent: 100, nextLesson: null });
  });
});
