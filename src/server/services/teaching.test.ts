import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
} from "@/server/errors";
import { getAssignedCourseIds } from "@/server/services/catalog";
import {
  countOpenQuestions,
  listTeacherQuestions,
} from "@/server/services/questions";
import { getCourseDashboard } from "@/server/services/teaching-stats";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({ db: { select: vi.fn() } }));
vi.mock("@/server/services/catalog", () => ({
  getAssignedCourseIds: vi.fn(async () => new Set<string>()),
}));

const mocked = vi.mocked(db);
const user = (role: CurrentUser["role"], id = `${role}-1`): CurrentUser => ({
  id,
  name: id,
  email: `${id}@example.com`,
  role,
});
const student = user("STUDENT");
const teacher = user("TEACHER", "lehrerin");
const admin = user("ADMIN");
const courseId = "00000000-0000-4000-8000-0000000000c1";

/** WHERE-Bedingung der ersten Abfrage als SQL-Text mit Parametern. */
function firstWhere() {
  const link = mocked.select.mock.results[0]!.value as ReturnType<typeof chain>;
  const where = vi.mocked(link.where as (condition: SQL) => unknown);
  return new PgDialect().sqlToQuery(where.mock.calls[0]![0]);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.select.mockReset();
  mocked.select.mockReturnValue(chain([]) as never);
});

describe("Fragen-Übersicht", () => {
  it("ist nichts für Studenten und Besucher", async () => {
    await expect(listTeacherQuestions(student)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(listTeacherQuestions(null)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    await expect(countOpenQuestions(student)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocked.select).not.toHaveBeenCalled();
  });

  it("Lehrer sehen nur Fragen unter EIGENEN Beiträgen", async () => {
    await listTeacherQuestions(teacher, "all");
    const { sql, params } = firstWhere();
    expect(sql).toContain(`"posts"."authorId" = $1`);
    expect(params).toContain(teacher.id);
  });

  it("der Admin sieht alle Beiträge", async () => {
    await listTeacherQuestions(admin, "all");
    expect(firstWhere().params).not.toContain(admin.id);
  });

  it("„Offen“ schließt beantwortete Fragen aus; unbekannter Filter = offen", async () => {
    await listTeacherQuestions(teacher, "quatsch");
    expect(firstWhere().sql).toContain("not exists");
  });

  it("zählt nur Fragen anderer (nicht die des Lehrers selbst) und keine ausgeblendeten", async () => {
    await countOpenQuestions(teacher);
    const { sql } = firstWhere();
    expect(sql).toContain(`"post_comments"."authorId" <> "posts"."authorId"`);
    expect(sql).toContain(`"post_comments"."hiddenAt" is null`);
    expect(sql).toContain(`"post_comments"."parentId" is null`);
  });
});

describe("Lehrer-Dashboard", () => {
  it("ist nichts für Studenten", async () => {
    await expect(getCourseDashboard(student, courseId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("fremde Kurse gibt es für Lehrer nicht", async () => {
    vi.mocked(getAssignedCourseIds).mockResolvedValueOnce(new Set(["anderer"]));
    await expect(getCourseDashboard(teacher, courseId)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(mocked.select).not.toHaveBeenCalled();
  });

  it("zugewiesene Lehrer sehen ihren Kurs (ohne Lektionen: leer)", async () => {
    vi.mocked(getAssignedCourseIds).mockResolvedValueOnce(new Set([courseId]));
    mocked.select
      .mockReturnValueOnce(
        chain([{ id: courseId, title: "Kurs", section: "Bereich" }]) as never,
      )
      .mockReturnValueOnce(chain([]) as never);
    await expect(getCourseDashboard(teacher, courseId)).resolves.toEqual({
      course: { id: courseId, title: "Kurs", section: "Bereich" },
      studentCount: 0,
      lessons: [],
      students: [],
      quizzes: [],
    });
  });

  it("zählt nur Studentenkonten und wertet Fortschritt und Quizze aus", async () => {
    const lessonId = "00000000-0000-4000-8000-0000000000d1";
    const quizId = "00000000-0000-4000-8000-0000000000e1";
    const question = {
      id: "q1",
      prompt: "Fatha?",
      options: [
        { id: "a", text: "ـَ" },
        { id: "b", text: "ـِ" },
      ],
      correctOptionId: "a",
      explanation: "",
    };
    const progressChain = chain([
      {
        userId: "s1",
        name: "Amina",
        lessonId,
        completedAt: new Date("2026-10-08"),
      },
    ]);
    const attemptChain = chain([
      {
        userId: "s1",
        name: "Amina",
        quizId,
        answers: { q1: "b" },
        snapshot: [question],
        score: 0,
        total: 1,
        createdAt: new Date("2026-10-09"),
      },
    ]);
    mocked.select
      .mockReturnValueOnce(
        chain([{ id: courseId, title: "Kurs", section: "Bereich" }]) as never,
      )
      .mockReturnValueOnce(
        chain([{ id: lessonId, title: "Vokale", published: true }]) as never,
      )
      .mockReturnValueOnce(progressChain as never)
      .mockReturnValueOnce(
        chain([{ id: quizId, title: "Quiz", lessonId }]) as never,
      )
      .mockReturnValueOnce(attemptChain as never);

    const result = await getCourseDashboard(admin, courseId);
    expect(result.studentCount).toBe(1);
    expect(result.lessons[0]).toMatchObject({ completedCount: 1 });
    expect(result.students[0]).toMatchObject({
      name: "Amina",
      percent: 100,
      quizAverage: 0,
    });
    expect(result.quizzes[0]).toMatchObject({
      averagePercent: 0,
      hardest: [{ wrongPercent: 100, commonWrongAnswer: "ـِ" }],
    });
    // Beide Abfragen auf Nutzer filtern nach Rolle STUDENT.
    for (const link of [progressChain, attemptChain]) {
      const where = vi.mocked(link.where as (condition: SQL) => unknown);
      const { params } = new PgDialect().sqlToQuery(where.mock.calls[0]![0]);
      expect(params).toContain("STUDENT");
    }
  });
});
