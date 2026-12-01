import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { NotFoundError } from "@/server/errors";
import {
  getCourse,
  getLesson,
  getSection,
  getSectionTree,
  listSections,
} from "@/server/services/catalog";
import { exercisesForLesson } from "@/server/services/exercise-content";
import { signedMaterialsForLesson } from "@/server/services/material-urls";
import { quizForLesson } from "@/server/services/quiz-content";
import { chain } from "@/test/db-mock";

vi.mock("@/server/db", () => ({ db: { select: vi.fn() } }));
vi.mock("@/server/services/exercise-content", () => ({
  exercisesForLesson: vi.fn(async () => ({
    exercises: [{ id: "e1" }],
    audio: { بَ: "http://storage/ba" },
  })),
  countExercises: vi.fn(async () => 4),
}));
vi.mock("@/server/services/quiz-content", () => ({
  quizForLesson: vi.fn(async () => ({ id: "quiz-1" })),
  hasQuiz: vi.fn(async () => true),
}));
vi.mock("@/server/services/material-urls", () => ({
  signedMaterialsForLesson: vi.fn(async () => [{ id: "m1" }]),
  countMaterials: vi.fn(async () => 2),
}));

// Die Services fragen die Datenbank in fester Reihenfolge ab. Hier geben wir
// die Ergebnisse der Reihe nach vor (`mockReturnValueOnce`).
const select = vi.mocked(db.select);
function queueResults(...results: unknown[]) {
  for (const result of results) {
    select.mockReturnValueOnce(chain(result) as never);
  }
}

const user = (role: CurrentUser["role"], id: string = role): CurrentUser => ({
  id,
  name: role,
  email: `${id}@example.com`,
  role,
});
const student = user("STUDENT");
const teacher = user("TEACHER", "teacher-a");

const ids = {
  fiqh: "00000000-0000-4000-8000-000000000001",
  aqida: "00000000-0000-4000-8000-000000000002",
  courseA: "00000000-0000-4000-8000-0000000000a1",
  courseB: "00000000-0000-4000-8000-0000000000b1",
  lesson1: "00000000-0000-4000-8000-000000000101",
  lesson2: "00000000-0000-4000-8000-000000000102",
  lesson3: "00000000-0000-4000-8000-000000000103",
};

const section = (id: string, slug: string, parentId: string | null = null) => ({
  id,
  slug,
  title: slug,
  titleAr: null,
  description: "",
  parentId,
  parent: null,
});

beforeEach(() => {
  select.mockReset();
  // Weitere Abfragen (z. B. Fortschritt) liefern ohne Vorgabe eine leere Liste.
  select.mockReturnValue(chain([]) as never);
  vi.mocked(signedMaterialsForLesson).mockClear();
  vi.mocked(exercisesForLesson).mockClear();
  vi.mocked(quizForLesson).mockClear();
});

describe("listSections", () => {
  it("blendet Bereiche ohne sichtbaren Kurs aus", async () => {
    queueResults(
      [section(ids.fiqh, "fiqh"), section(ids.aqida, "aqida")],
      [
        { id: ids.courseA, sectionId: ids.fiqh, published: true },
        { id: ids.courseB, sectionId: ids.aqida, published: false },
      ],
    );
    const result = await listSections(student);
    expect(result.map((s) => s.slug)).toEqual(["fiqh"]);
    expect(result[0]?.courseCount).toBe(1);
  });

  it("zeigt einem Lehrer Bereiche mit seinen unveröffentlichten Kursen", async () => {
    queueResults(
      [{ courseId: ids.courseB }], // Zuweisungen des Lehrers
      [section(ids.fiqh, "fiqh"), section(ids.aqida, "aqida")],
      [
        { id: ids.courseA, sectionId: ids.fiqh, published: true },
        { id: ids.courseB, sectionId: ids.aqida, published: false },
      ],
    );
    const result = await listSections(teacher);
    expect(result.map((s) => s.slug)).toEqual(["fiqh", "aqida"]);
  });

  it("liefert für die Startseite auch leere Bereiche – ohne unsichtbare Kurse zu zählen", async () => {
    queueResults(
      [section(ids.fiqh, "fiqh"), section(ids.aqida, "aqida")],
      [
        { id: ids.courseA, sectionId: ids.fiqh, published: true },
        { id: ids.courseB, sectionId: ids.aqida, published: false },
      ],
    );
    const result = await listSections(student, { topLevel: true });
    expect(result.map((s) => [s.slug, s.courseCount])).toEqual([
      ["fiqh", 1],
      ["aqida", 0],
    ]);
  });

  it("Startseite: nur oberste Bereiche, mit den Titeln ihrer Unterbereiche", async () => {
    const lesen = "00000000-0000-4000-8000-000000000003";
    queueResults(
      [
        section(ids.fiqh, "arabisch"),
        {
          ...section(lesen, "lesen", ids.fiqh),
          parent: { slug: "arabisch", title: "arabisch" },
        },
        section(ids.aqida, "aqida"),
      ],
      [{ id: ids.courseA, sectionId: lesen, published: true }],
    );
    const home = await listSections(student, { topLevel: true });
    expect(
      home.map((s) => [s.slug, s.courseCount, s.subsectionTitles]),
    ).toEqual([
      ["arabisch", 0, ["lesen"]],
      ["aqida", 0, []],
    ]);

    // Ohne `topLevel`: flach, nur Bereiche mit sichtbarem Kurs – mit Elternteil.
    queueResults(
      [
        section(ids.fiqh, "arabisch"),
        {
          ...section(lesen, "lesen", ids.fiqh),
          parent: { slug: "arabisch", title: "arabisch" },
        },
      ],
      [{ id: ids.courseA, sectionId: lesen, published: true }],
    );
    const flat = await listSections(student);
    expect(flat.map((s) => [s.slug, s.parent?.slug ?? null])).toEqual([
      ["lesen", "arabisch"],
    ]);
  });
});

describe("getSection", () => {
  it("meldet einen Bereich nur mit Entwürfen als nicht vorhanden", async () => {
    queueResults(
      [section(ids.aqida, "aqida")],
      [
        {
          id: ids.courseB,
          slug: "b",
          title: "B",
          description: "",
          published: false,
        },
      ],
    );
    await expect(getSection(student, "aqida")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("zählt nur sichtbare Lektionen", async () => {
    queueResults(
      [section(ids.fiqh, "fiqh")],
      [
        {
          id: ids.courseA,
          slug: "a",
          title: "A",
          description: "",
          published: true,
        },
      ],
      [], // keine Unterbereiche
      [
        { courseId: ids.courseA, published: true, freePreview: false },
        { courseId: ids.courseA, published: false, freePreview: false },
      ],
    );
    const result = await getSection(null, "fiqh");
    expect(result.courses[0]?.lessonCount).toBe(1);
    expect(result.subsections).toEqual([]);
  });

  it("zeigt einen Bereich ohne Kurse, wenn er Unterbereiche hat – leere mit 0 Kursen", async () => {
    const lesen = "00000000-0000-4000-8000-000000000003";
    const verstehen = "00000000-0000-4000-8000-000000000004";
    queueResults(
      [section(ids.fiqh, "arabisch")],
      [], // keine eigenen Kurse
      [
        section(lesen, "lesen", ids.fiqh),
        section(verstehen, "verstehen", ids.fiqh),
      ],
      [
        { id: ids.courseA, sectionId: lesen, published: true },
        { id: ids.courseB, sectionId: verstehen, published: false },
      ],
    );
    const result = await getSection(student, "arabisch");
    expect(result.courses).toEqual([]);
    expect(
      result.subsections.map((s) => [s.slug, s.courseCount, s.parent?.slug]),
    ).toEqual([
      ["lesen", 1, "arabisch"],
      ["verstehen", 0, "arabisch"],
    ]);
  });

  it("meldet einen Bereich ohne Kurse und ohne Unterbereiche als nicht vorhanden", async () => {
    queueResults([section(ids.fiqh, "leer")], [], []);
    await expect(getSection(student, "leer")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("getSectionTree", () => {
  const treeSection = [
    { id: ids.fiqh, slug: "fiqh", title: "Fiqh", titleAr: null },
  ];
  const treeCourses = [
    { id: ids.courseA, slug: "a", title: "A", published: true },
    { id: ids.courseB, slug: "b", title: "B", published: false },
  ];
  const treeLessons = [
    {
      id: ids.lesson1,
      courseId: ids.courseA,
      slug: "eins",
      title: "Eins",
      published: true,
      freePreview: true,
    },
    {
      id: ids.lesson2,
      courseId: ids.courseA,
      slug: "entwurf",
      title: "Entwurf",
      published: false,
      freePreview: false,
    },
    {
      id: ids.lesson3,
      courseId: ids.courseB,
      slug: "drei",
      title: "Drei",
      published: true,
      freePreview: false,
    },
  ];

  it("zeigt Studenten nur Veröffentlichtes – mit eigenen Häkchen", async () => {
    queueResults(treeSection, treeCourses, treeLessons, [
      { lessonId: ids.lesson1 },
    ]);
    const tree = await getSectionTree(student, "fiqh");
    expect(tree.courses.map((c) => c.slug)).toEqual(["a"]);
    expect(tree.courses[0]?.lessons.map((l) => l.slug)).toEqual(["eins"]);
    expect(tree.courses[0]?.lessons[0]?.completed).toBe(true);
    expect(tree.courses[0]?.progress).toEqual({ completed: 1, total: 1 });
  });

  it("zeigt dem zugewiesenen Lehrer Entwürfe nur in seinem Kurs", async () => {
    queueResults(
      [{ courseId: ids.courseB }],
      treeSection,
      treeCourses,
      treeLessons,
    );
    const tree = await getSectionTree(teacher, "fiqh");
    expect(tree.courses.map((c) => c.slug)).toEqual(["a", "b"]);
    // Kurs A ist nicht seiner: der Entwurf darin bleibt verborgen.
    expect(tree.courses[0]?.lessons.map((l) => l.slug)).toEqual(["eins"]);
    expect(tree.courses[1]?.lessons.map((l) => l.slug)).toEqual(["drei"]);
  });

  it("gibt Besuchern Titel, aber keinen Fortschritt", async () => {
    queueResults(treeSection, treeCourses, treeLessons);
    const tree = await getSectionTree(null, "fiqh");
    expect(tree.courses[0]?.progress).toBeNull();
    expect(tree.courses[0]?.lessons.every((l) => !l.completed)).toBe(true);
  });

  it("meldet einen Bereich nur mit Entwürfen als nicht vorhanden", async () => {
    queueResults(treeSection, [treeCourses[1]]);
    await expect(getSectionTree(student, "fiqh")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

// Ergebnis der Kurs-Abfrage (Kurs + Bereich).
const courseRow = (published: boolean) => [
  {
    course: {
      id: ids.courseA,
      slug: "grundlagen",
      title: "Grundlagen",
      description: "",
      published,
    },
    section: { slug: "fiqh", title: "Fiqh", titleAr: null },
  },
];

const lessonList = [
  {
    id: ids.lesson1,
    slug: "eins",
    title: "Eins",
    published: true,
    freePreview: true,
  },
  {
    id: ids.lesson2,
    slug: "entwurf",
    title: "Entwurf",
    published: false,
    freePreview: false,
  },
  {
    id: ids.lesson3,
    slug: "drei",
    title: "Drei",
    published: true,
    freePreview: false,
  },
];

describe("getCourse", () => {
  it("verbirgt einen unveröffentlichten Kurs vor Studenten", async () => {
    queueResults(courseRow(false));
    await expect(
      getCourse(student, "fiqh", "grundlagen"),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("zeigt Studenten nur veröffentlichte Lektionen, ohne Bearbeiten-Recht", async () => {
    queueResults(courseRow(true), lessonList);
    const result = await getCourse(student, "fiqh", "grundlagen");
    expect(result.lessons.map((l) => l.slug)).toEqual(["eins", "drei"]);
    expect(result.canEdit).toBe(false);
  });

  it("zeigt dem zugewiesenen Lehrer auch Entwürfe und erlaubt Bearbeiten", async () => {
    queueResults([{ courseId: ids.courseA }], courseRow(false), lessonList);
    const result = await getCourse(teacher, "fiqh", "grundlagen");
    expect(result.lessons).toHaveLength(3);
    expect(result.canEdit).toBe(true);
  });
});

describe("getCourse – Fortschritt", () => {
  it("zeigt Angemeldeten Häkchen und Fortschritt – nur sichtbare Lektionen zählen", async () => {
    // Häkchen an "eins" und am Entwurf "zwei" (für Studenten unsichtbar).
    queueResults(courseRow(true), lessonList, [
      { lessonId: ids.lesson1 },
      { lessonId: ids.lesson2 },
    ]);
    const result = await getCourse(student, "fiqh", "grundlagen");
    expect(result.lessons.map((l) => l.completed)).toEqual([true, false]);
    expect(result.progress).toMatchObject({
      completed: 1,
      total: 2,
      percent: 50,
      nextLesson: { slug: "drei" },
    });
  });

  it("gibt Besuchern keinen Fortschritt", async () => {
    queueResults(courseRow(true), lessonList);
    const result = await getCourse(null, "fiqh", "grundlagen");
    expect(result.progress).toBeNull();
    expect(result.lessons.every((l) => !l.completed)).toBe(true);
  });
});

describe("getLesson", () => {
  const content = "# Titel\n\nErster Absatz.\n\nGeheimer zweiter Absatz.";

  it("gibt Besuchern bei Nicht-Probelektionen nur den Anfang", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(null, "fiqh", "grundlagen", "drei");
    expect(result.isTeaser).toBe(true);
    expect(result.content).toBe("Erster Absatz.");
    expect(result.content).not.toContain("Geheimer");
  });

  it("gibt Besuchern bei Anrissen KEINE Datei-URLs, nur die Anzahl", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(null, "fiqh", "grundlagen", "drei");
    expect(result.materials).toEqual([]);
    expect(result.hiddenMaterialCount).toBe(2);
    expect(vi.mocked(signedMaterialsForLesson)).not.toHaveBeenCalled();
  });

  it("gibt Besuchern bei Anrissen weder Übungen noch Aufnahmen, nur die Anzahl", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(null, "fiqh", "grundlagen", "drei");
    expect(result.exercises).toEqual([]);
    expect(result.audio).toEqual({});
    expect(result.hiddenExerciseCount).toBe(4);
    expect(vi.mocked(exercisesForLesson)).not.toHaveBeenCalled();
  });

  it("gibt Besuchern bei Anrissen kein Quiz – nur den Hinweis, dass es eins gibt", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(null, "fiqh", "grundlagen", "drei");
    expect(result.quiz).toBeNull();
    expect(result.hasHiddenQuiz).toBe(true);
    expect(vi.mocked(quizForLesson)).not.toHaveBeenCalled();
  });

  it("gibt Angemeldeten das Quiz (ohne Lösungen, siehe quizzes.test.ts)", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(student, "fiqh", "grundlagen", "drei");
    expect(result.quiz).toEqual({ id: "quiz-1" });
    expect(result.hasHiddenQuiz).toBe(false);
  });

  it("gibt Angemeldeten die Übungen samt Aufnahmen", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(student, "fiqh", "grundlagen", "drei");
    expect(result.exercises).toEqual([{ id: "e1" }]);
    expect(result.audio).toEqual({ بَ: "http://storage/ba" });
    expect(result.hiddenExerciseCount).toBe(0);
  });

  it("gibt Angemeldeten die Dateien mit signierten URLs", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(student, "fiqh", "grundlagen", "drei");
    expect(result.materials).toEqual([{ id: "m1" }]);
    expect(result.hiddenMaterialCount).toBe(0);
  });

  it("gibt Besuchern Probelektionen vollständig", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(null, "fiqh", "grundlagen", "eins");
    expect(result.isTeaser).toBe(false);
    expect(result.content).toBe(content);
  });

  it("gibt Studenten jede veröffentlichte Lektion vollständig", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(student, "fiqh", "grundlagen", "drei");
    expect(result.isTeaser).toBe(false);
  });

  it("überspringt Entwürfe bei vorher/nächste", async () => {
    queueResults(courseRow(true), lessonList, [{ content }]);
    const result = await getLesson(student, "fiqh", "grundlagen", "eins");
    expect(result.previous).toBeNull();
    expect(result.next?.slug).toBe("drei");
  });

  it("meldet einen Entwurf für Studenten als nicht vorhanden", async () => {
    queueResults(courseRow(true), lessonList);
    await expect(
      getLesson(student, "fiqh", "grundlagen", "entwurf"),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
