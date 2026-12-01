import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ConflictError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import { toViewerExercises } from "@/server/services/exercise-content";
import {
  createExercise,
  deleteExercise,
  describeIssuePath,
  reorderExercises,
  updateExercise,
} from "@/server/services/exercises";
import { requireLessonEditor } from "@/server/services/lessons";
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
vi.mock("@/server/services/pronunciation-urls", () => ({
  signedPronunciationUrls: vi.fn(async () => ({})),
}));
// Die Bearbeitungsrechte für Lektionen sind in lessons.test.ts getestet –
// hier nur: "darf" oder "darf nicht".
vi.mock("@/server/services/lessons", () => ({
  requireLessonEditor: vi.fn(),
}));

const mocked = vi.mocked(db);
const editorCheck = vi.mocked(requireLessonEditor);

const teacher: CurrentUser = {
  id: "teacher-1",
  name: "Lehrerin",
  email: "l@example.com",
  role: "TEACHER",
};
const lessonId = "00000000-0000-4000-8000-000000000101";
const exerciseId = "00000000-0000-4000-8000-000000000201";

const harakatInput = {
  title: "Fatha, Kasra, Damma",
  type: "HARAKAT_READING",
  data: {
    items: [
      { text: "بَ", transliteration: "ba" },
      { text: "بِ", transliteration: "bi" },
    ],
  },
};

const storedRow = {
  id: exerciseId,
  lessonId,
  title: "Alt",
  type: "HARAKAT_READING",
  data: harakatInput.data,
};

beforeEach(() => {
  vi.resetAllMocks();
  editorCheck.mockResolvedValue({ courseId: "c1", slug: "l1" });
});

describe("createExercise", () => {
  it("verlangt eine Anmeldung", async () => {
    await expect(
      createExercise(null, lessonId, harakatInput),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("verweigert, wenn der Nutzer die Lektion nicht bearbeiten darf", async () => {
    editorCheck.mockRejectedValue(new NotFoundError("gibt es nicht"));
    await expect(
      createExercise(teacher, lessonId, harakatInput),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("legt die Übung am Ende der Lektion an", async () => {
    mocked.select.mockReturnValue(chain([{ value: 2 }]) as never);
    const insert = chain([{ id: exerciseId }]);
    mocked.insert.mockReturnValue(insert as never);
    await expect(
      createExercise(teacher, lessonId, harakatInput),
    ).resolves.toEqual({ id: exerciseId });
    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({
        lessonId,
        type: "HARAKAT_READING",
        sortOrder: 3,
      }),
    );
  });

  it("nennt bei Fehlern die genaue Stelle", async () => {
    const error = await createExercise(teacher, lessonId, {
      ...harakatInput,
      data: {
        items: [
          { text: "بَ", transliteration: "ba" },
          { text: "bi", transliteration: "bi" },
        ],
      },
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors.data).toEqual([
      "Silbe 2, Arabisch: Muss arabische Schrift enthalten.",
    ]);
    expect(mocked.insert).not.toHaveBeenCalled();
  });
});

describe("updateExercise", () => {
  it("speichert neue Inhalte", async () => {
    mocked.select.mockReturnValue(chain([storedRow]) as never);
    const update = chain(undefined);
    mocked.update.mockReturnValue(update as never);
    await expect(
      updateExercise(teacher, exerciseId, harakatInput),
    ).resolves.toEqual({ lessonId });
    expect(update.set).toHaveBeenCalledWith({
      title: harakatInput.title,
      data: harakatInput.data,
    });
  });

  it("lässt den Typ nicht ändern", async () => {
    mocked.select.mockReturnValue(chain([storedRow]) as never);
    await expect(
      updateExercise(teacher, exerciseId, {
        title: "Neu",
        type: "LETTER_RECOGNITION",
        data: { letters: ["ba", "ta"], mode: "FORM_TO_NAME", questionCount: 5 },
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("meldet „gibt es nicht“, wenn die Lektion fremd ist", async () => {
    mocked.select.mockReturnValue(chain([storedRow]) as never);
    editorCheck.mockRejectedValue(new NotFoundError("Lektion"));
    await expect(
      updateExercise(teacher, exerciseId, harakatInput),
    ).rejects.toThrow("Diese Übung gibt es nicht.");
  });
});

describe("deleteExercise", () => {
  it("erlaubt zugewiesenen Lehrern das Löschen (so freigegeben)", async () => {
    mocked.select.mockReturnValue(chain([storedRow]) as never);
    mocked.delete.mockReturnValue(chain(undefined) as never);
    await expect(deleteExercise(teacher, exerciseId)).resolves.toEqual({
      lessonId,
    });
    expect(mocked.delete).toHaveBeenCalled();
  });

  it("behandelt ungültige IDs als „gibt es nicht“", async () => {
    await expect(deleteExercise(teacher, "kaputt")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(mocked.select).not.toHaveBeenCalled();
  });
});

describe("reorderExercises", () => {
  it("lehnt eine veraltete Liste ab", async () => {
    mocked.select.mockReturnValue(chain([{ id: exerciseId }]) as never);
    await expect(
      reorderExercises(teacher, lessonId, [
        exerciseId,
        "00000000-0000-4000-8000-000000000202",
      ]),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mocked.transaction).not.toHaveBeenCalled();
  });
});

describe("toViewerExercises", () => {
  it("überspringt gespeicherte Übungen mit ungültigen Daten", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = toViewerExercises([
      storedRow,
      { ...storedRow, id: "kaputt", data: { items: "nein" } },
    ]);
    expect(result.map((e) => e.id)).toEqual([exerciseId]);
    expect(error).toHaveBeenCalled();
  });
});

describe("describeIssuePath", () => {
  it("übersetzt Pfade in lesbare Stellen", () => {
    expect(describeIssuePath(["words", 1, "syllables", 0])).toBe(
      "Wort 2, Silbe 1",
    );
    expect(describeIssuePath(["questionCount"])).toBe("Anzahl der Fragen");
    expect(describeIssuePath(["items"])).toBe("");
    expect(describeIssuePath(["lines", 0, "words", 1, "transliteration"])).toBe(
      "Zeile 1, Wort 2, Umschrift",
    );
  });
});

describe("Lesetafel anlegen", () => {
  it("nennt die Karte, deren Teile nicht passen – und speichert nichts", async () => {
    const error = await createExercise(teacher, lessonId, {
      title: "Getrennt und zusammen",
      type: "READING_GRID",
      data: {
        cards: [
          { text: "كَتَبَ", transliteration: "kataba" },
          { text: "دَرَجَ", transliteration: "daraja", parts: ["دَ", "رَ"] },
        ],
      },
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors.data).toEqual([
      "Karte 2: Die Teile ergeben zusammen nicht das Wort.",
    ]);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("nennt eine Markierung, die nicht zum Wort passt", async () => {
    const error = await createExercise(teacher, lessonId, {
      title: "Langvokale",
      type: "READING_GRID",
      data: { cards: [{ text: "قَالَ", transliteration: "qāla", marks: [5] }] },
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors.data).toEqual([
      "Karte 1, Markierung: Die Markierung passt nicht zum Wort (zu wenige Buchstaben).",
    ]);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("verweigert ohne Recht an der Lektion", async () => {
    editorCheck.mockRejectedValue(new NotFoundError("gibt es nicht"));
    await expect(
      createExercise(teacher, lessonId, {
        title: "Tafel",
        type: "READING_GRID",
        data: { cards: [{ text: "بَ", transliteration: "ba" }] },
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.insert).not.toHaveBeenCalled();
  });
});
