import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import {
  deleteLessonNote,
  getLessonNote,
  listMyNotes,
  saveLessonNote,
} from "@/server/services/notes";
import { noteMaxLength } from "@/shared/schemas/notes";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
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
const hiddenLesson = { ...visibleLesson, published: false };

beforeEach(() => {
  vi.resetAllMocks();
  mocked.select.mockReturnValue(chain([]) as never);
});

describe("Notizen", () => {
  it("brauchen eine Anmeldung", async () => {
    await expect(getLessonNote(null, lessonId)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    await expect(
      saveLessonNote(null, lessonId, { body: "x" }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(listMyNotes(null)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it("gibt es nur zu sichtbaren Lektionen", async () => {
    queueSelect([hiddenLesson]);
    await expect(
      saveLessonNote(student, lessonId, { body: "geheim" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("speichert immer für den angemeldeten Nutzer – nie für eine mitgeschickte ID", async () => {
    const insert = chain(undefined);
    mocked.insert.mockReturnValue(insert as never);
    queueSelect([visibleLesson]);
    const note = await saveLessonNote(student, lessonId, {
      body: "Fatha = a  فَ",
      userId: "jemand-anders",
    });
    expect(note?.body).toBe("Fatha = a  فَ");
    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({ userId: student.id, lessonId }),
    );
  });

  it("leerer Text löscht die Notiz statt sie zu speichern", async () => {
    mocked.delete.mockReturnValue(chain(undefined) as never);
    queueSelect([visibleLesson]);
    await expect(
      saveLessonNote(student, lessonId, { body: "   \n" }),
    ).resolves.toBeNull();
    expect(mocked.delete).toHaveBeenCalled();
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it(`lehnt mehr als ${noteMaxLength} Zeichen ab`, async () => {
    await expect(
      saveLessonNote(student, lessonId, {
        body: "a".repeat(noteMaxLength + 1),
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("liest die eigene Notiz (oder null)", async () => {
    const updatedAt = new Date("2026-10-09T10:00:00Z");
    queueSelect([visibleLesson], [{ body: "Merken!", updatedAt }]);
    await expect(getLessonNote(student, lessonId)).resolves.toEqual({
      body: "Merken!",
      updatedAt: updatedAt.toISOString(),
    });
    queueSelect([visibleLesson], []);
    await expect(getLessonNote(student, lessonId)).resolves.toBeNull();
  });

  it("liest und löscht nur die EIGENE Notiz (Bedingung mit Nutzer-ID)", async () => {
    const reads = chain([]);
    queueSelect([visibleLesson]);
    mocked.select.mockReturnValueOnce(reads as never);
    await getLessonNote(student, lessonId);
    const removal = chain(undefined);
    mocked.delete.mockReturnValue(removal as never);
    queueSelect([visibleLesson]);
    await deleteLessonNote(student, lessonId);
    for (const link of [reads, removal]) {
      const where = vi.mocked(link.where as (condition: SQL) => unknown);
      const { sql, params } = new PgDialect().sqlToQuery(
        where.mock.calls[0]![0],
      );
      expect(sql).toContain(`"userId" = $1`);
      expect(params).toEqual([student.id, lessonId]);
    }
  });

  it("Löschen einer Notiz zu einer unsichtbaren Lektion geht nicht", async () => {
    queueSelect([]);
    await expect(deleteLessonNote(student, lessonId)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });

  it("„Meine Notizen“ zeigt nur Notizen zu sichtbaren Lektionen", async () => {
    const updatedAt = new Date("2026-10-09T10:00:00Z");
    const row = (published: boolean, slug: string) => ({
      body: `Notiz ${slug}`,
      updatedAt,
      lesson: { ...visibleLesson, slug, published },
      course: visibleLesson.course,
      section: visibleLesson.section,
    });
    queueSelect([row(true, "sichtbar"), row(false, "entwurf")]);
    const notes = await listMyNotes(student);
    expect(notes.map((note) => note.lesson.slug)).toEqual(["sichtbar"]);
    expect(notes[0]).not.toHaveProperty("lesson.published");
  });
});
