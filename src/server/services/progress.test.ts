import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import { recordLearningSteps } from "@/server/services/activity";
import { getMyProgress, setLessonCompleted } from "@/server/services/progress";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/services/activity", () => ({
  recordLearningSteps: vi.fn(),
}));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), delete: vi.fn() },
}));

const mocked = vi.mocked(db);
function queueSelect(...results: unknown[]) {
  for (const result of results) {
    mocked.select.mockReturnValueOnce(chain(result) as never);
  }
}

const student: CurrentUser = {
  id: "student-1",
  name: "S",
  email: "s@example.com",
  role: "STUDENT",
};
const lessonId = "00000000-0000-4000-8000-000000000101";
const courseId = "00000000-0000-4000-8000-0000000000a1";

const visibleLesson = {
  id: lessonId,
  title: "Eins",
  slug: "eins",
  published: true,
  freePreview: false,
  course: { id: courseId, slug: "kurs", published: true },
  section: { slug: "bereich" },
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("setLessonCompleted", () => {
  it("verlangt eine Anmeldung", async () => {
    await expect(
      setLessonCompleted(null, lessonId, true),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("verlangt true oder false", async () => {
    await expect(
      setLessonCompleted(student, lessonId, "ja"),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("speichert das Häkchen für den angemeldeten Nutzer – idempotent", async () => {
    queueSelect([visibleLesson]);
    const insert = chain(undefined);
    mocked.insert.mockReturnValue(insert as never);
    await setLessonCompleted(student, lessonId, true);
    expect(insert.values).toHaveBeenCalledWith({
      userId: student.id,
      lessonId,
    });
    expect(insert.onConflictDoNothing).toHaveBeenCalled();
  });

  it("nur das erste Abschließen zählt als Lernschritt", async () => {
    queueSelect([visibleLesson]);
    mocked.insert.mockReturnValue(chain([{ lessonId }]) as never);
    await setLessonCompleted(student, lessonId, true);
    expect(vi.mocked(recordLearningSteps)).toHaveBeenCalledWith(student.id);

    vi.mocked(recordLearningSteps).mockClear();
    queueSelect([visibleLesson]);
    mocked.insert.mockReturnValue(chain([]) as never); // schon abgeschlossen
    await setLessonCompleted(student, lessonId, true);
    expect(vi.mocked(recordLearningSteps)).not.toHaveBeenCalled();
  });

  it("verweigert Entwürfe, die der Student nicht sehen darf", async () => {
    queueSelect([{ ...visibleLesson, published: false }]);
    await expect(
      setLessonCompleted(student, lessonId, true),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("behandelt ungültige IDs als „gibt es nicht“", async () => {
    await expect(
      setLessonCompleted(student, "kaputt", true),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.select).not.toHaveBeenCalled();
  });

  it("nimmt das Häkchen wieder weg", async () => {
    queueSelect([visibleLesson]);
    mocked.delete.mockReturnValue(chain(undefined) as never);
    await setLessonCompleted(student, lessonId, false);
    expect(mocked.delete).toHaveBeenCalled();
  });
});

describe("getMyProgress", () => {
  const lesson = (id: string, published = true) => ({
    id,
    courseId,
    slug: id,
    title: id,
    published,
    freePreview: false,
  });

  it("ist leer ohne abgeschlossene Lektionen", async () => {
    queueSelect([]);
    await expect(getMyProgress(student)).resolves.toEqual({ courses: [] });
  });

  it("rechnet nur sichtbare Lektionen und nennt die nächste offene", async () => {
    queueSelect(
      [
        { lessonId: "l1", completedAt: new Date("2026-10-01"), courseId },
        { lessonId: "l2", completedAt: new Date("2026-10-05"), courseId },
      ],
      [
        {
          id: courseId,
          slug: "kurs",
          title: "Kurs",
          published: true,
          section: { slug: "b", title: "B" },
        },
      ],
      [lesson("l1"), lesson("l2", false), lesson("l3"), lesson("l4")],
    );
    const { courses } = await getMyProgress(student);
    expect(courses).toEqual([
      expect.objectContaining({
        completed: 1,
        total: 3,
        percent: 33,
        nextLesson: { slug: "l3", title: "l3" },
        lastActivityAt: new Date("2026-10-05").toISOString(),
      }),
    ]);
  });

  it("lässt Kurse weg, die der Nutzer nicht mehr sehen darf", async () => {
    queueSelect(
      [{ lessonId: "l1", completedAt: new Date(), courseId }],
      [
        {
          id: courseId,
          slug: "kurs",
          title: "Kurs",
          published: false,
          section: { slug: "b", title: "B" },
        },
      ],
      [lesson("l1")],
    );
    await expect(getMyProgress(student)).resolves.toEqual({ courses: [] });
  });
});
