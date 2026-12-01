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
  createLesson,
  deleteLesson,
  getCourseForEditor,
  listEditableCourses,
  listLessonMoveTargets,
  moveLesson,
  reorderLessons,
  setLessonFreePreview,
  setLessonPublished,
  updateLesson,
} from "@/server/services/lessons";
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

const user = (role: CurrentUser["role"], id: string = role): CurrentUser => ({
  id,
  name: role,
  email: `${id}@example.com`,
  role,
});
const admin = user("ADMIN");
const student = user("STUDENT");
const teacherA = user("TEACHER", "teacher-a");

const courseA = "00000000-0000-4000-8000-0000000000a1";
const courseB = "00000000-0000-4000-8000-0000000000b1";
const lesson1 = "00000000-0000-4000-8000-000000000101";
const lesson2 = "00000000-0000-4000-8000-000000000102";

// teacherA ist Kurs A zugewiesen (erste DB-Abfrage bei Lehrern).
const assignedToA = [{ courseId: courseA }];

beforeEach(() => {
  vi.resetAllMocks();
});

describe("Lehrer bearbeiten nur zugewiesene Kurse", () => {
  it("ein Lehrer sieht den Editor seines Kurses", async () => {
    queueSelect(
      assignedToA,
      [{ id: courseA }],
      [
        {
          id: courseA,
          title: "A",
          slug: "a",
          published: false,
          section: { id: "s", slug: "s", title: "S" },
        },
      ],
      [],
    );
    const course = await getCourseForEditor(teacherA, courseA);
    expect(course.isAdmin).toBe(false);
  });

  it("ein Lehrer bekommt für fremde Kurse 'gibt es nicht'", async () => {
    queueSelect(assignedToA);
    await expect(getCourseForEditor(teacherA, courseB)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("ein Lehrer kann in fremden Kursen keine Lektion anlegen", async () => {
    queueSelect(assignedToA);
    await expect(
      createLesson(teacherA, { courseId: courseB, title: "Neu" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("ein Lehrer kann Lektionen fremder Kurse nicht ändern oder veröffentlichen", async () => {
    for (const call of [
      () => updateLesson(teacherA, lesson1, { title: "X" }),
      () => setLessonPublished(teacherA, lesson1, true),
      () => setLessonFreePreview(teacherA, lesson1, true),
    ]) {
      // 1. Lektion gehört zu Kurs B, 2. Zuweisungen des Lehrers: nur A.
      queueSelect([{ courseId: courseB }], assignedToA);
      await expect(call()).rejects.toBeInstanceOf(NotFoundError);
    }
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("Studenten können nichts bearbeiten", async () => {
    await expect(getCourseForEditor(student, courseA)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    queueSelect([{ courseId: courseA }]);
    await expect(
      setLessonPublished(student, lesson1, true),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("ohne Anmeldung kommt zuerst 'bitte anmelden'", async () => {
    await expect(createLesson(null, {})).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    await expect(
      setLessonPublished(null, lesson1, true),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });
});

describe("createLesson", () => {
  it("legt eine Lektion unveröffentlicht und ohne Probe-Status am Ende an", async () => {
    queueSelect(assignedToA, [{ id: courseA }], [], [{ value: 2 }]);
    const insertChain = chain([{ id: lesson1 }]);
    mocked.insert.mockReturnValue(insertChain as never);

    await createLesson(teacherA, { courseId: courseA, title: "Sukun" });
    expect(insertChain.values).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: "sukun",
        published: false,
        freePreview: false,
        sortOrder: 3,
      }),
    );
  });
});

describe("deleteLesson", () => {
  it("ist für Lehrer verboten – auch im eigenen Kurs", async () => {
    await expect(deleteLesson(teacherA, lesson1)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });

  it("darf vom Admin ausgeführt werden, wenn keine Dateien daran hängen", async () => {
    queueSelect([{ value: 0 }], [{ value: 0 }], [{ value: 0 }], [{ value: 0 }]);
    mocked.delete.mockReturnValue(chain([{ courseId: courseA }]) as never);
    await expect(deleteLesson(admin, lesson1)).resolves.toEqual({
      courseId: courseA,
    });
  });

  it("löscht keine Lektion mit Dateien (die blieben sonst verwaist im Speicher)", async () => {
    queueSelect([{ value: 2 }]);
    await expect(deleteLesson(admin, lesson1)).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });
});

describe("deleteLesson mit Karteikarten", () => {
  it("löscht keine Lektion, die noch Karteikarten hat", async () => {
    queueSelect([{ value: 0 }], [{ value: 0 }], [{ value: 0 }], [{ value: 3 }]);
    await expect(deleteLesson(admin, lesson1)).rejects.toThrow(/Karteikarten/);
    expect(mocked.delete).not.toHaveBeenCalled();
  });
});

describe("deleteLesson mit Quiz", () => {
  it("löscht keine Lektion, die noch ein Quiz hat", async () => {
    queueSelect([{ value: 0 }], [{ value: 0 }], [{ value: 1 }]);
    await expect(deleteLesson(admin, lesson1)).rejects.toThrow(/Quiz/);
    expect(mocked.delete).not.toHaveBeenCalled();
  });
});

describe("deleteLesson mit Übungen", () => {
  it("löscht keine Lektion, an der noch Übungen hängen", async () => {
    queueSelect([{ value: 0 }], [{ value: 1 }]);
    await expect(deleteLesson(admin, lesson1)).rejects.toThrow(/Übungen/);
    expect(mocked.delete).not.toHaveBeenCalled();
  });
});

describe("reorderLessons", () => {
  it("lehnt Lektionen aus einem anderen Kurs ab", async () => {
    queueSelect(assignedToA, [{ id: courseA }], [{ id: lesson1 }]);
    await expect(
      reorderLessons(teacherA, courseA, [lesson1, lesson2]),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mocked.transaction).not.toHaveBeenCalled();
  });
});

describe("listEditableCourses", () => {
  it("liefert einem Lehrer ohne Zuweisung eine leere Liste", async () => {
    queueSelect([]);
    await expect(listEditableCourses(teacherA)).resolves.toEqual([]);
  });

  it("ist für Studenten verboten", async () => {
    await expect(listEditableCourses(student)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});

describe("moveLesson", () => {
  const courseC = "00000000-0000-4000-8000-0000000000c1";
  const lessonRow = [{ courseId: courseA, slug: "vokale" }];
  const sameSection = [
    { id: courseA, sectionId: "s1" },
    { id: courseB, sectionId: "s1" },
  ];
  const updateMock = () => {
    const updateChain = chain(undefined);
    mocked.update.mockReturnValue(updateChain as never);
    return updateChain;
  };

  it("der Admin verschiebt ans Ende des neuen Levels und behält den Slug", async () => {
    // Lektion, Kurs A, Kurs B, Bereiche, Slug frei, höchste Position im Ziel.
    queueSelect(
      lessonRow,
      [{ id: courseA }],
      [{ id: courseB }],
      sameSection,
      [],
      [{ value: 4 }],
    );
    const updateChain = updateMock();
    await expect(
      moveLesson(admin, lesson1, { courseId: courseB }),
    ).resolves.toEqual({
      courseId: courseB,
      slug: "vokale",
    });
    expect(updateChain.set).toHaveBeenCalledWith({
      courseId: courseB,
      slug: "vokale",
      sortOrder: 5,
    });
  });

  it("hängt -2 an, wenn der Slug im neuen Level schon vergeben ist", async () => {
    queueSelect(
      lessonRow,
      [{ id: courseA }],
      [{ id: courseB }],
      sameSection,
      [{ id: lesson2 }], // „vokale“ ist im Ziel vergeben
      [], // „vokale-2“ ist frei
      [{ value: null }], // Ziel noch leer
    );
    const updateChain = updateMock();
    await moveLesson(admin, lesson1, { courseId: courseB });
    expect(updateChain.set).toHaveBeenCalledWith({
      courseId: courseB,
      slug: "vokale-2",
      sortOrder: 0,
    });
  });

  it("ein Lehrer, der beiden Kursen zugewiesen ist, darf verschieben", async () => {
    const both = [{ courseId: courseA }, { courseId: courseB }];
    queueSelect(
      lessonRow,
      both,
      [{ id: courseA }],
      both,
      [{ id: courseB }],
      sameSection,
      [],
      [{ value: 0 }],
    );
    updateMock();
    await expect(
      moveLesson(teacherA, lesson1, { courseId: courseB }),
    ).resolves.toEqual({
      courseId: courseB,
      slug: "vokale",
    });
  });

  it("ein Lehrer darf nicht in einen Kurs verschieben, der ihm nicht zugewiesen ist", async () => {
    queueSelect(lessonRow, assignedToA, [{ id: courseA }], assignedToA);
    await expect(
      moveLesson(teacherA, lesson1, { courseId: courseB }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("ein Lehrer darf keine Lektion aus einem fremden Kurs holen", async () => {
    // Lektion liegt in Kurs B, der Lehrer hat nur A.
    queueSelect([{ courseId: courseB, slug: "x" }], assignedToA);
    await expect(
      moveLesson(teacherA, lesson1, { courseId: courseA }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("Studenten und Besucher dürfen nicht verschieben", async () => {
    await expect(
      moveLesson(null, lesson1, { courseId: courseB }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
    queueSelect(lessonRow);
    await expect(
      moveLesson(student, lesson1, { courseId: courseB }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("lehnt dasselbe Level und ungültige Eingaben ab", async () => {
    queueSelect(lessonRow, [{ id: courseA }]);
    await expect(
      moveLesson(admin, lesson1, { courseId: courseA }),
    ).rejects.toBeInstanceOf(ValidationError);
    queueSelect(lessonRow, [{ id: courseA }]);
    await expect(
      moveLesson(admin, lesson1, { courseId: "kein-uuid" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("verschiebt nicht in einen anderen Bereich", async () => {
    queueSelect(
      lessonRow,
      [{ id: courseA }],
      [{ id: courseC }],
      [
        { id: courseA, sectionId: "s1" },
        { id: courseC, sectionId: "s2" },
      ],
    );
    await expect(
      moveLesson(admin, lesson1, { courseId: courseC }),
    ).rejects.toMatchObject({
      fieldErrors: {
        courseId: [expect.stringMatching(/innerhalb eines Bereichs/)],
      },
    });
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("ein unbekanntes Ziel-Level gibt es nicht", async () => {
    queueSelect(lessonRow, [{ id: courseA }], []);
    await expect(
      moveLesson(admin, lesson1, { courseId: courseB }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.update).not.toHaveBeenCalled();
  });
});

describe("listLessonMoveTargets", () => {
  it("zeigt einem Lehrer nur seine Level des Bereichs – mit Level-Nummer", async () => {
    const courseC = "00000000-0000-4000-8000-0000000000c1";
    const assigned = [{ courseId: courseA }, { courseId: courseC }];
    queueSelect(
      [{ courseId: courseA, slug: "vokale" }],
      assigned,
      [{ id: courseA }],
      assigned,
      [{ sectionId: "s1" }],
      [
        { id: courseA, title: "Alphabet" },
        { id: courseB, title: "Fremd" },
        { id: courseC, title: "Wörter" },
      ],
    );
    await expect(listLessonMoveTargets(teacherA, lesson1)).resolves.toEqual([
      { id: courseA, title: "Alphabet", level: 1, current: true },
      { id: courseC, title: "Wörter", level: 3, current: false },
    ]);
  });
});
