import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import {
  getGoalStatus,
  recordLearningSteps,
  setDailyGoal,
} from "@/server/services/activity";
import { createFlashcard, deleteFlashcard } from "@/server/services/flashcards";
import { requireLessonEditor } from "@/server/services/lessons";
import {
  addQuizMistakes,
  getReviewCounts,
  getReviewSession,
  reviewCard,
} from "@/server/services/review";
import { signedPronunciationUrls } from "@/server/services/pronunciation-urls";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/server/services/catalog", () => ({
  getAssignedCourseIds: vi.fn(async () => new Set<string>()),
}));
vi.mock("@/server/services/lessons", () => ({ requireLessonEditor: vi.fn() }));
vi.mock("@/server/services/pronunciation-urls", () => ({
  signedPronunciationUrls: vi.fn(async () => ({
    بَ: "https://speicher.example/ba.mp3",
  })),
}));

const mocked = vi.mocked(db);
function queueSelect(...results: unknown[]) {
  for (const result of results) {
    mocked.select.mockReturnValueOnce(chain(result) as never);
  }
}

const student: CurrentUser = {
  id: "studentin",
  name: "S",
  email: "s@example.com",
  role: "STUDENT",
};
const lessonId = "00000000-0000-4000-8000-000000000101";
const now = new Date("2026-10-09T10:00:00Z");

const completedLesson = (published = true) => ({
  id: lessonId,
  title: "Die kurzen Vokale",
  published,
  freePreview: false,
  course: { id: "kurs", published: true },
});
const harakatExercise = {
  id: "e1",
  lessonId,
  title: "Harakat",
  type: "HARAKAT_READING",
  data: {
    items: [
      { text: "بَ", transliteration: "ba" },
      { text: "بِ", transliteration: "bi" },
    ],
  },
};

/** Abfragen von availableCards: Lektionen, Übungen, Lehrer-Karten, Quiz-Schlüssel. */
function queueCards() {
  queueSelect([completedLesson()], [harakatExercise], [], []);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.select.mockReset();
  mocked.select.mockReturnValue(chain([]) as never);
  mocked.insert.mockReturnValue(chain(undefined) as never);
});

describe("Wiederholung", () => {
  it("braucht eine Anmeldung", async () => {
    await expect(getReviewSession(null)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    await expect(
      reviewCard(null, { cardKey: "text:بَ", rating: "good" }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("Sitzung: Karten aus abgeschlossenen Lektionen, mit Aussprache", async () => {
    queueCards();
    queueSelect([]); // noch kein Lernstand
    const session = await getReviewSession(student, now);
    expect(session.cards.map((card) => card.key)).toEqual([
      "text:بَ",
      "text:بِ",
    ]);
    expect(session.cards[0]).toMatchObject({
      front: "بَ",
      back: "ba",
      frontArabic: true,
      audioUrl: "https://speicher.example/ba.mp3",
      lessonTitle: "Die kurzen Vokale",
    });
    expect(session.cards[1]!.audioUrl).toBeNull();
    expect(session.newCount).toBe(2);
  });

  it("Zahlen für die Startseite: wie die Sitzung, aber ohne Aussprache zu signieren", async () => {
    await expect(getReviewCounts(null)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    vi.mocked(signedPronunciationUrls).mockClear();
    queueCards();
    queueSelect([]);
    expect(await getReviewCounts(student, now)).toEqual({
      dueCount: 0,
      newCount: 2,
    });
    expect(signedPronunciationUrls).not.toHaveBeenCalled();
  });

  it("speichert die Bewertung für den angemeldeten Nutzer (neue Karte, gewusst → morgen)", async () => {
    queueCards();
    queueSelect([]); // noch kein Lernstand für diese Karte
    const insert = chain(undefined);
    mocked.insert.mockReturnValue(insert as never);
    await expect(
      reviewCard(student, { cardKey: "text:بَ", rating: "good" }, now),
    ).resolves.toEqual({ box: 1, dueOn: "2026-10-10" });
    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: student.id,
        cardKey: "text:بَ",
        box: 1,
        dueOn: "2026-10-10",
        firstReviewedOn: "2026-10-09",
      }),
    );
  });

  it("fremde oder erfundene Karten lassen sich nicht bewerten", async () => {
    queueCards();
    await expect(
      reviewCard(student, { cardKey: "text:كتب", rating: "good" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("Karten aus Lektionen, die man nicht (mehr) sehen darf, gibt es nicht", async () => {
    // Lektion wurde wieder zum Entwurf → keine Übungen/Karten abgefragt,
    // nur noch die Quiz-Schlüssel.
    queueSelect([completedLesson(false)], []);
    await expect(
      reviewCard(student, { cardKey: "text:بَ", rating: "good" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("lehnt unbekannte Bewertungen ab", async () => {
    await expect(
      reviewCard(student, { cardKey: "text:بَ", rating: "super" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("falsche Quizantworten werden sofort fällige Karten (Fach 1)", async () => {
    const insert = chain(undefined);
    mocked.insert.mockReturnValue(insert as never);
    await addQuizMistakes(student.id, "quiz-1", ["q2"], now);
    expect(insert.values).toHaveBeenCalledWith([
      expect.objectContaining({
        userId: student.id,
        cardKey: "quiz:quiz-1:q2",
        box: 1,
        dueOn: "2026-10-09",
      }),
    ]);
    mocked.insert.mockClear();
    await addQuizMistakes(student.id, "quiz-1", [], now);
    expect(mocked.insert).not.toHaveBeenCalled();
  });
});

describe("Lehrer-Karten", () => {
  it("nur, wer die Lektion bearbeiten darf", async () => {
    vi.mocked(requireLessonEditor).mockRejectedValueOnce(new ForbiddenError());
    await expect(
      createFlashcard(student, lessonId, {
        front: "Wuḍūʾ",
        back: "Gebetswaschung",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("prüft die Eingaben (Aussprache nur mit arabischer Schrift)", async () => {
    await expect(
      createFlashcard({ ...student, role: "TEACHER" }, lessonId, {
        front: "Wuḍūʾ",
        back: "Gebetswaschung",
        audioText: "wudu",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("legt die Karte mit der Nutzer-ID aus der Session an", async () => {
    const insert = chain([{ id: "neu" }]);
    mocked.insert.mockReturnValue(insert as never);
    const teacher = { ...student, id: "lehrerin", role: "TEACHER" as const };
    await createFlashcard(teacher, lessonId, {
      front: "Wuḍūʾ",
      back: "Gebetswaschung",
      audioText: "وُضُوء",
      createdById: "jemand-anders",
    });
    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({
        lessonId,
        createdById: "lehrerin",
        audioText: "وُضُوء",
      }),
    );
  });

  it("Karten fremder Kurse: „gibt es nicht“", async () => {
    queueSelect([{ lessonId }]);
    vi.mocked(requireLessonEditor).mockRejectedValueOnce(
      new NotFoundError("Diese Lektion gibt es nicht."),
    );
    await expect(
      deleteFlashcard(student, "00000000-0000-4000-8000-0000000000f1"),
    ).rejects.toThrow("Diese Karte gibt es nicht.");
    expect(mocked.delete).not.toHaveBeenCalled();
  });
});

describe("Tagesziel und Serie", () => {
  it("erlaubt nur 5, 10 oder 20", async () => {
    await expect(
      setDailyGoal(student, { dailyGoal: 7 }),
    ).rejects.toBeInstanceOf(ValidationError);
    const insert = chain(undefined);
    mocked.insert.mockReturnValue(insert as never);
    await setDailyGoal(student, { dailyGoal: "20" });
    expect(insert.values).toHaveBeenCalledWith({
      userId: student.id,
      dailyGoal: 20,
    });
  });

  it("zählt Schritte heute und die Serie (frühere Tage mit ihrem damaligen Ziel)", async () => {
    queueSelect(
      [{ dailyGoal: 10 }],
      [
        { day: "2026-10-09", steps: 4, goal: 5 }, // heute: aktuelles Ziel 10
        { day: "2026-10-08", steps: 5, goal: 5 }, // damals erreicht
        { day: "2026-10-07", steps: 20, goal: 20 },
        { day: "2026-10-06", steps: 3, goal: 10 }, // nicht erreicht
      ],
    );
    await expect(getGoalStatus(student, now)).resolves.toEqual({
      dailyGoal: 10,
      today: 4,
      reached: false,
      streak: 2,
    });
  });

  it("ein Fehler beim Zählen bricht nichts ab", async () => {
    mocked.select.mockImplementationOnce(() => {
      throw new Error("Datenbank weg");
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(recordLearningSteps(student.id)).resolves.toBeUndefined();
    log.mockRestore();
  });
});
