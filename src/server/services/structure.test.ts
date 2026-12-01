import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import {
  createCourse,
  createSection,
  deleteCourse,
  deleteSection,
  listSectionsForAdmin,
  reorderCourses,
  reorderSections,
  setCoursePublished,
  updateSection,
} from "@/server/services/structure";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    transaction: vi.fn(),
  },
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
const teacher = user("TEACHER");
const student = user("STUDENT");

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

beforeEach(() => {
  vi.resetAllMocks();
});

describe("Rechte: nur ADMIN verwaltet Bereiche und Kurse", () => {
  const calls: [string, (actor: CurrentUser | null) => Promise<unknown>][] = [
    ["listSectionsForAdmin", (a) => listSectionsForAdmin(a)],
    ["createSection", (a) => createSection(a, { title: "X" })],
    ["updateSection", (a) => updateSection(a, uuid(1), { title: "X" })],
    ["deleteSection", (a) => deleteSection(a, uuid(1))],
    ["reorderSections", (a) => reorderSections(a, [uuid(1)])],
    [
      "createCourse",
      (a) => createCourse(a, { sectionId: uuid(1), title: "X" }),
    ],
    ["setCoursePublished", (a) => setCoursePublished(a, uuid(2), true)],
    ["deleteCourse", (a) => deleteCourse(a, uuid(2))],
    ["reorderCourses", (a) => reorderCourses(a, uuid(1), [uuid(2)])],
  ];

  it.each(calls)("%s verlangt eine Anmeldung", async (_name, call) => {
    await expect(call(null)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it.each(calls)(
    "%s ist für Lehrer und Studenten verboten",
    async (_name, call) => {
      for (const actor of [teacher, student]) {
        await expect(call(actor)).rejects.toBeInstanceOf(ForbiddenError);
      }
      // … und dabei wurde die Datenbank nicht einmal gefragt.
      expect(mocked.select).not.toHaveBeenCalled();
      expect(mocked.insert).not.toHaveBeenCalled();
      expect(mocked.update).not.toHaveBeenCalled();
      expect(mocked.delete).not.toHaveBeenCalled();
    },
  );
});

describe("ungültige IDs", () => {
  it("behandelt eine ungültige ID wie 'gibt es nicht', ohne die DB zu fragen", async () => {
    await expect(deleteSection(admin, "xyz")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      setCoursePublished(admin, "' OR 1=1 --", true),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.select).not.toHaveBeenCalled();
    expect(mocked.update).not.toHaveBeenCalled();
  });
});

describe("createSection", () => {
  it("erzeugt einen freien Slug und hängt den Bereich ans Ende", async () => {
    queueSelect([{ id: "x" }], [], [{ value: 4 }]); // "sira" vergeben, "sira-2" frei, max sortOrder 4
    const insertChain = chain([{ id: uuid(9) }]);
    mocked.insert.mockReturnValue(insertChain as never);

    await expect(createSection(admin, { title: "Sira" })).resolves.toEqual({
      id: uuid(9),
    });
    expect(insertChain.values).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "sira-2", sortOrder: 5 }),
    );
  });

  it("meldet einen gleichzeitig vergebenen Slug als Feldfehler", async () => {
    queueSelect([], [{ value: null }]);
    const uniqueViolation = Object.assign(new Error("Failed query"), {
      cause: Object.assign(new Error("duplicate key"), { code: "23505" }),
    });
    const insertChain = chain([]);
    insertChain.returning = vi.fn(() => Promise.reject(uniqueViolation));
    mocked.insert.mockReturnValue(insertChain as never);

    await expect(
      createSection(admin, { title: "Sira" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("Unterbereiche (nur eine Ebene)", () => {
  it("legt einen Unterbereich unter einem obersten Bereich an", async () => {
    queueSelect([{ parentId: null }], [], [{ value: 1 }]); // Eltern oben, Slug frei, max 1
    const insertChain = chain([{ id: uuid(9) }]);
    mocked.insert.mockReturnValue(insertChain as never);
    await createSection(admin, { title: "Lesen", parentId: uuid(1) });
    expect(insertChain.values).toHaveBeenCalledWith(
      expect.objectContaining({ parentId: uuid(1) }),
    );
  });

  it("lehnt einen Unterbereich als Elternteil ab (keine zweite Ebene)", async () => {
    queueSelect([{ parentId: uuid(2) }]);
    await expect(
      createSection(admin, { title: "Tief", parentId: uuid(1) }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("lehnt einen unbekannten Elternteil ab", async () => {
    queueSelect([]);
    await expect(
      createSection(admin, { title: "X", parentId: uuid(1) }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("ein Bereich kann nicht unter sich selbst hängen", async () => {
    await expect(
      updateSection(admin, uuid(1), { title: "X", parentId: uuid(1) }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("ein Bereich mit eigenen Unterbereichen kann nicht darunter hängen", async () => {
    queueSelect([{ parentId: null }], [{ value: 2 }]);
    await expect(
      updateSection(admin, uuid(1), { title: "X", parentId: uuid(3) }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.update).not.toHaveBeenCalled();
  });
});

describe("deleteSection / deleteCourse", () => {
  it("löscht keinen Bereich, der noch Kurse enthält", async () => {
    queueSelect([{ value: 2 }]);
    await expect(deleteSection(admin, uuid(1))).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });

  it("löscht keinen Bereich mit Unterbereichen", async () => {
    queueSelect([{ value: 0 }], [{ value: 2 }]); // keine Level, 2 Unterbereiche
    await expect(deleteSection(admin, uuid(1))).rejects.toThrow(
      "Unterbereiche",
    );
  });

  it("löscht einen leeren Bereich", async () => {
    queueSelect([{ value: 0 }], [{ value: 0 }]);
    mocked.delete.mockReturnValue(chain([{ id: uuid(1) }]) as never);
    await expect(deleteSection(admin, uuid(1))).resolves.toBeUndefined();
  });

  it("löscht keinen Kurs, der noch Lektionen enthält", async () => {
    queueSelect(
      [
        {
          id: uuid(2),
          sectionId: uuid(1),
          slug: "k",
          title: "K",
          description: "",
          published: false,
          section: { id: uuid(1), slug: "s", title: "S" },
        },
      ],
      [{ value: 3 }],
    );
    await expect(deleteCourse(admin, uuid(2))).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });
});

describe("reorderSections / reorderCourses", () => {
  it("speichert die neue Reihenfolge in einer Transaktion", async () => {
    queueSelect([{ id: uuid(1) }, { id: uuid(2) }]);
    const tx = { update: vi.fn(() => chain([])) };
    mocked.transaction.mockImplementation((async (
      fn: (t: typeof tx) => Promise<void>,
    ) => fn(tx)) as never);

    await reorderSections(admin, [uuid(2), uuid(1)]);
    expect(tx.update).toHaveBeenCalledTimes(2);
  });

  it("lehnt eine veraltete oder manipulierte Liste ab", async () => {
    queueSelect([{ id: uuid(1) }, { id: uuid(2) }]);
    await expect(
      reorderSections(admin, [uuid(1), uuid(3)]),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mocked.transaction).not.toHaveBeenCalled();
  });

  it("lehnt Kurse aus einem anderen Bereich ab", async () => {
    queueSelect([{ id: uuid(2) }]); // Bereich enthält nur Kurs 2
    await expect(
      reorderCourses(admin, uuid(1), [uuid(2), uuid(7)]),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("lehnt ungültige IDs schon bei der Prüfung ab", async () => {
    await expect(reorderSections(admin, ["keine-uuid"])).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(mocked.select).not.toHaveBeenCalled();
  });
});

describe("createCourse", () => {
  it("legt neue Kurse immer unveröffentlicht an", async () => {
    queueSelect([{ id: uuid(1) }], [], [{ value: 0 }]);
    const insertChain = chain([{ id: uuid(5) }]);
    mocked.insert.mockReturnValue(insertChain as never);

    await createCourse(admin, { sectionId: uuid(1), title: "Neu" });
    expect(insertChain.values).toHaveBeenCalledWith(
      expect.objectContaining({ published: false, slug: "neu", sortOrder: 1 }),
    );
  });

  it("meldet einen unbekannten Bereich am Feld sectionId", async () => {
    queueSelect([]);
    const error = await createCourse(admin, {
      sectionId: uuid(1),
      title: "Neu",
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors).toHaveProperty("sectionId");
  });
});
