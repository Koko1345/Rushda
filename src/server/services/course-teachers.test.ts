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
  assignTeacher,
  getCourseTeachers,
  unassignTeacher,
} from "@/server/services/course-teachers";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), delete: vi.fn() },
}));

const mocked = vi.mocked(db);
const queueSelect = (...results: unknown[]) => {
  for (const result of results) {
    mocked.select.mockReturnValueOnce(chain(result) as never);
  }
};

const user = (role: CurrentUser["role"]): CurrentUser => ({
  id: `id-${role}`,
  name: role,
  email: `${role.toLowerCase()}@example.com`,
  role,
});
const admin = user("ADMIN");
const courseId = "00000000-0000-4000-8000-0000000000a1";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("Rechte: nur ADMIN weist Lehrer zu", () => {
  const calls: [string, (actor: CurrentUser | null) => Promise<unknown>][] = [
    ["getCourseTeachers", (a) => getCourseTeachers(a, courseId)],
    ["assignTeacher", (a) => assignTeacher(a, courseId, { userId: "t1" })],
    ["unassignTeacher", (a) => unassignTeacher(a, courseId, { userId: "t1" })],
  ];

  it.each(calls)("%s verlangt eine Anmeldung", async (_name, call) => {
    await expect(call(null)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it.each(calls)(
    "%s ist für Lehrer und Studenten verboten",
    async (_name, call) => {
      // Ein Lehrer darf sich also auch NICHT selbst einem Kurs zuweisen.
      for (const actor of [user("TEACHER"), user("STUDENT")]) {
        await expect(call(actor)).rejects.toBeInstanceOf(ForbiddenError);
      }
      expect(mocked.insert).not.toHaveBeenCalled();
      expect(mocked.delete).not.toHaveBeenCalled();
    },
  );
});

describe("getCourseTeachers", () => {
  it("bietet nur Lehrer an, die noch nicht zugewiesen sind", async () => {
    const amina = { id: "t1", name: "Amina", email: "a@example.com" };
    const bilal = { id: "t2", name: "Bilal", email: "b@example.com" };
    queueSelect([amina], [amina, bilal]);
    await expect(getCourseTeachers(admin, courseId)).resolves.toEqual({
      assigned: [amina],
      available: [bilal],
    });
  });
});

describe("assignTeacher", () => {
  it("weist einen Lehrer zu", async () => {
    queueSelect([{ id: courseId }], [{ role: "TEACHER" }]);
    const insertChain = chain([]);
    mocked.insert.mockReturnValue(insertChain as never);
    await assignTeacher(admin, courseId, { userId: "t1" });
    expect(insertChain.values).toHaveBeenCalledWith({ courseId, userId: "t1" });
    // Doppelte Zuweisung ist kein Fehler.
    expect(insertChain.onConflictDoNothing).toHaveBeenCalled();
  });

  it.each(["STUDENT", "ADMIN"] as const)(
    "lehnt einen Nutzer mit Rolle %s ab",
    async (role) => {
      queueSelect([{ id: courseId }], [{ role }]);
      await expect(
        assignTeacher(admin, courseId, { userId: "u1" }),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(mocked.insert).not.toHaveBeenCalled();
    },
  );

  it("lehnt einen unbekannten Nutzer ab", async () => {
    queueSelect([{ id: courseId }], []);
    await expect(
      assignTeacher(admin, courseId, { userId: "gibt-es-nicht" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("meldet einen unbekannten Kurs", async () => {
    queueSelect([]);
    await expect(
      assignTeacher(admin, courseId, { userId: "t1" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("verlangt eine Auswahl", async () => {
    await expect(
      assignTeacher(admin, courseId, { userId: "" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.select).not.toHaveBeenCalled();
  });
});
