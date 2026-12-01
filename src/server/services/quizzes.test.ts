import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import { loadVisibleLessonById } from "@/server/services/catalog";
import { recordLearningSteps } from "@/server/services/activity";
import { requireLessonEditor } from "@/server/services/lessons";
import { addQuizMistakes } from "@/server/services/review";
import { quizForLesson } from "@/server/services/quiz-content";
import {
  deleteQuiz,
  listMyQuizResults,
  saveQuiz,
  submitQuizAttempt,
} from "@/server/services/quizzes";
import type { QuizQuestion } from "@/shared/schemas/quizzes";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), delete: vi.fn() },
}));
// Rechte für Lektionen sind in lessons.test.ts / catalog.test.ts getestet.
vi.mock("@/server/services/lessons", () => ({ requireLessonEditor: vi.fn() }));
vi.mock("@/server/services/activity", () => ({
  recordLearningSteps: vi.fn(),
}));
vi.mock("@/server/services/review", () => ({ addQuizMistakes: vi.fn() }));
vi.mock("@/server/services/catalog", () => ({
  loadVisibleLessonById: vi.fn(),
  getAssignedCourseIds: vi.fn(async () => new Set()),
}));

const mocked = vi.mocked(db);
const editorCheck = vi.mocked(requireLessonEditor);
const visibleCheck = vi.mocked(loadVisibleLessonById);
function queueSelect(...results: unknown[]) {
  for (const result of results) {
    mocked.select.mockReturnValueOnce(chain(result) as never);
  }
}

const user = (role: CurrentUser["role"]): CurrentUser => ({
  id: `${role}-1`,
  name: role,
  email: `${role}@example.com`,
  role,
});
const student = user("STUDENT");
const teacher = user("TEACHER");
const admin = user("ADMIN");

const lessonId = "00000000-0000-4000-8000-000000000101";
const quizId = "00000000-0000-4000-8000-000000000301";
const attemptId = "00000000-0000-4000-8000-000000000401";

const questions: QuizQuestion[] = [
  {
    id: "q1",
    prompt: "Welcher Buchstabe hat einen Punkt unten?",
    options: [
      { id: "a", text: "ب" },
      { id: "b", text: "ت" },
    ],
    correctOptionId: "a",
    explanation: "Bā hat einen Punkt unten.",
  },
  {
    id: "q2",
    prompt: "Wie liest man بِ?",
    options: [
      { id: "a", text: "ba" },
      { id: "b", text: "bi" },
    ],
    correctOptionId: "b",
    explanation: "",
  },
];
const quizRow = { id: quizId, lessonId, title: "Quiz", questions };

beforeEach(() => {
  vi.resetAllMocks();
  editorCheck.mockResolvedValue({ courseId: "c1", slug: "l1" });
  visibleCheck.mockResolvedValue({} as never);
});

describe("quizForLesson (Anzeige)", () => {
  it("schickt weder Lösungen noch Erklärungen an den Browser", async () => {
    queueSelect([quizRow], []);
    const quiz = await quizForLesson(lessonId, student);
    const json = JSON.stringify(quiz);
    expect(json).toContain("Welcher Buchstabe");
    expect(json).not.toContain("correctOptionId");
    expect(json).not.toContain("Punkt unten.");
    expect(quiz?.myStats).toBeNull();
  });
});

describe("saveQuiz", () => {
  const input = { title: "Quiz", questions };

  it("verlangt eine Anmeldung", async () => {
    await expect(saveQuiz(null, lessonId, input)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it("verweigert, wenn der Nutzer die Lektion nicht bearbeiten darf", async () => {
    editorCheck.mockRejectedValue(new NotFoundError("gibt es nicht"));
    await expect(saveQuiz(student, lessonId, input)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("legt an oder ersetzt (eins je Lektion)", async () => {
    const insert = chain([{ id: quizId }]);
    mocked.insert.mockReturnValue(insert as never);
    await expect(saveQuiz(teacher, lessonId, input)).resolves.toEqual({
      id: quizId,
    });
    expect(insert.onConflictDoUpdate).toHaveBeenCalled();
  });

  it("nennt bei Fehlern die genaue Stelle", async () => {
    const error = await saveQuiz(teacher, lessonId, {
      title: "Quiz",
      questions: [
        questions[0],
        {
          ...questions[1],
          options: [
            { id: "a", text: "ba" },
            { id: "b", text: " " },
          ],
        },
      ],
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors.questions).toEqual([
      "Frage 2, Antwort 2, Text: Antwort fehlt.",
    ]);
  });
});

describe("deleteQuiz", () => {
  it("verweigert Lehrern das Löschen, wenn es schon Ergebnisse gibt", async () => {
    queueSelect([{ id: quizId }], [{ value: 3 }]);
    await expect(deleteQuiz(teacher, lessonId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });

  it("erlaubt Lehrern das Löschen ohne Ergebnisse", async () => {
    queueSelect([{ id: quizId }], [{ value: 0 }]);
    mocked.delete.mockReturnValue(chain(undefined) as never);
    await expect(deleteQuiz(teacher, lessonId)).resolves.toEqual({
      deletedAttempts: 0,
    });
  });

  it("erlaubt dem Admin das Löschen samt Ergebnissen", async () => {
    queueSelect([{ id: quizId }], [{ value: 3 }]);
    mocked.delete.mockReturnValue(chain(undefined) as never);
    await expect(deleteQuiz(admin, lessonId)).resolves.toEqual({
      deletedAttempts: 3,
    });
  });
});

describe("submitQuizAttempt", () => {
  const answers = { q1: "a", q2: "a" };

  it("verlangt eine Anmeldung (Besucher können nicht abgeben)", async () => {
    await expect(
      submitQuizAttempt(null, quizId, { answers }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("behandelt Quizze unsichtbarer Lektionen als „gibt es nicht“", async () => {
    queueSelect([quizRow]);
    visibleCheck.mockRejectedValue(new NotFoundError("Lektion"));
    await expect(
      submitQuizAttempt(student, quizId, { answers }),
    ).rejects.toThrow("Dieses Quiz gibt es nicht.");
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("speichert nichts, wenn eine Frage fehlt", async () => {
    queueSelect([quizRow]);
    await expect(
      submitQuizAttempt(student, quizId, { answers: { q1: "a" } }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("bewertet auf dem Server, speichert mit Kopie der Fragen, gibt Lösungen zurück", async () => {
    queueSelect([quizRow], [{ score: 1, total: 2 }]);
    const insert = chain([{ id: attemptId }]);
    mocked.insert.mockReturnValue(insert as never);
    const result = await submitQuizAttempt(student, quizId, { answers });
    expect(insert.values).toHaveBeenCalledWith({
      quizId,
      userId: student.id,
      answers,
      snapshot: questions,
      score: 1,
      total: 2,
    });
    expect(result.score).toBe(1);
    expect(result.questions[1]).toMatchObject({
      chosenOptionId: "a",
      correctOptionId: "b",
      correct: false,
    });
    expect(result.questions[0]!.explanation).toBe("Bā hat einen Punkt unten.");
    expect(result.stats).toEqual({
      attempts: 1,
      bestScore: 1,
      lastScore: 1,
      total: 2,
    });
    // Die falsch beantwortete Frage kommt als Karte in die Wiederholung,
    // die Abgabe zählt als Lernschritt.
    expect(vi.mocked(addQuizMistakes)).toHaveBeenCalledWith(
      student.id,
      quizId,
      [questions[1]!.id],
    );
    expect(vi.mocked(recordLearningSteps)).toHaveBeenCalledWith(student.id);
  });
});

describe("listMyQuizResults", () => {
  const row = (score: number, published = true) => ({
    quizId,
    title: "Quiz",
    score,
    total: 2,
    createdAt: new Date("2026-10-08"),
    lesson: { title: "L", slug: "l", published, freePreview: false },
    course: { id: "c1", slug: "k", published: true },
    sectionSlug: "b",
  });

  it("fasst Versuche je Quiz zusammen", async () => {
    queueSelect([row(1), row(2)]);
    const results = await listMyQuizResults(student);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      lesson: { href: "/bereiche/b/k/l" },
      stats: { attempts: 2, bestScore: 2, lastScore: 1 },
    });
  });

  it("zeigt keine Ergebnisse zu inzwischen unsichtbaren Lektionen", async () => {
    queueSelect([row(1, false)]);
    await expect(listMyQuizResults(student)).resolves.toEqual([]);
  });
});
