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
  completePronunciationUpload,
  deletePronunciation,
  listMissingPronunciations,
  listPronunciationTargets,
  requestPronunciationUpload,
} from "@/server/services/pronunciations";
import * as storage from "@/server/storage";
import { createTicket, verifyTicket } from "@/server/uploads/ticket";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/env", () => ({
  env: { BETTER_AUTH_SECRET: "x".repeat(40) },
}));
vi.mock("@/server/db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    transaction: vi.fn(),
  },
}));
vi.mock("@/server/storage", () => ({
  objectKey: (area: string, id: string) => `${area}/${id}`,
  presignUpload: vi.fn(async () => "http://storage/upload-url"),
  presignDownload: vi.fn(async () => "http://storage/download-url"),
  headObject: vi.fn(),
  readObjectStart: vi.fn(),
  copyObject: vi.fn(),
  deleteObject: vi.fn(async () => {}),
}));

const mocked = vi.mocked(db);
const store = vi.mocked(storage);

const admin: CurrentUser = {
  id: "admin-1",
  name: "Admin",
  email: "a@example.com",
  role: "ADMIN",
};
const teacher: CurrentUser = { ...admin, id: "teacher-1", role: "TEACHER" };
const student: CurrentUser = { ...admin, id: "student-1", role: "STUDENT" };

const objectId = "00000000-0000-4000-8000-0000000000aa";
const wavStart = new TextEncoder().encode("RIFF$\u0000\u0000\u0000WAVEfmt ");
const pdfStart = new TextEncoder().encode("%PDF-1.7\n");

const ticketFor = (
  overrides: Partial<Parameters<typeof createTicket>[0]> = {},
) =>
  createTicket({
    objectId,
    target: { kind: "pronunciation", text: "بَ" },
    userId: admin.id,
    mimeType: "audio/wav",
    size: 1000,
    filename: "aussprache",
    expiresAt: Date.now() + 60_000,
    ...overrides,
  });

/** Transaktion: ruft den Callback mit einem `tx`, der sich wie `db` verhält. */
function mockTransaction(existing: { id: string; storageKey: string } | null) {
  const tx = {
    select: vi.fn(() => chain(existing ? [existing] : [])),
    update: vi.fn(() => chain(undefined)),
    insert: vi.fn(() => chain([{ id: "neu" }])),
  };
  mocked.transaction.mockImplementation((async (
    callback: (t: typeof tx) => unknown,
  ) => callback(tx)) as never);
  return tx;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("requestPronunciationUpload", () => {
  const valid = { text: "بَ", mimeType: "audio/mpeg", size: 1000 };

  it("verlangt eine Anmeldung", async () => {
    await expect(
      requestPronunciationUpload(null, valid),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it.each([
    ["Lehrer", teacher],
    ["Student", student],
  ])(
    "verweigert %s – die Bibliothek pflegt nur der Admin",
    async (_l, user) => {
      await expect(
        requestPronunciationUpload(user, valid),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(store.presignUpload).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["PDF", { mimeType: "application/pdf" }],
    ["Video", { mimeType: "video/mp4" }],
    ["zu große Aufnahme", { size: 10 * 1024 * 1024 + 1 }],
    ["Text ohne Arabisch", { text: "ba" }],
    ["leerer Text", { text: " ‏ " }],
  ])("lehnt %s ab", async (_label, change) => {
    await expect(
      requestPronunciationUpload(admin, { ...valid, ...change }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(store.presignUpload).not.toHaveBeenCalled();
  });

  it("normalisiert den Text im Ticket (Reihenfolge der Harakat, Tatweel)", async () => {
    const result = await requestPronunciationUpload(admin, {
      ...valid,
      text: " ـبَّ ",
    });
    expect(verifyTicket(result.ticket)?.target).toEqual({
      kind: "pronunciation",
      text: "بَّ",
    });
    expect(store.presignUpload.mock.calls[0]![0]).toMatch(/^pending\//);
  });
});

describe("completePronunciationUpload", () => {
  beforeEach(() => {
    store.headObject.mockResolvedValue({ size: 1000 });
    store.readObjectStart.mockResolvedValue(wavStart);
  });

  it("verweigert Nicht-Admins", async () => {
    await expect(
      completePronunciationUpload(teacher, ticketFor({ userId: teacher.id })),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("nimmt kein Ticket für eine Lektionsdatei an", async () => {
    const token = ticketFor({
      target: {
        kind: "material",
        lessonId: "00000000-0000-4000-8000-000000000001",
      },
    });
    await expect(
      completePronunciationUpload(admin, token),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(store.headObject).not.toHaveBeenCalled();
  });

  it("lehnt ein PDF ab, das als WAV angemeldet wurde, und löscht es", async () => {
    store.readObjectStart.mockResolvedValue(pdfStart);
    await expect(
      completePronunciationUpload(admin, ticketFor()),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(store.deleteObject).toHaveBeenCalledWith(`pending/${objectId}`);
    expect(store.copyObject).not.toHaveBeenCalled();
    expect(mocked.transaction).not.toHaveBeenCalled();
  });

  it("legt eine neue Aufnahme an", async () => {
    const tx = mockTransaction(null);
    await expect(
      completePronunciationUpload(admin, ticketFor()),
    ).resolves.toEqual({ id: "neu", replaced: false });
    expect(store.copyObject).toHaveBeenCalledWith(
      `pending/${objectId}`,
      `pronunciations/${objectId}`,
    );
    expect(tx.insert).toHaveBeenCalled();
  });

  it("ersetzt eine vorhandene Aufnahme und löscht die alte Datei", async () => {
    const tx = mockTransaction({ id: "alt", storageKey: "pronunciations/alt" });
    await expect(
      completePronunciationUpload(admin, ticketFor()),
    ).resolves.toEqual({ id: "alt", replaced: true });
    expect(tx.update).toHaveBeenCalled();
    expect(tx.insert).not.toHaveBeenCalled();
    expect(store.deleteObject).toHaveBeenCalledWith("pronunciations/alt");
  });

  it("Doppelklick: lässt die schon gespeicherte Datei in Ruhe", async () => {
    mocked.transaction.mockRejectedValue(
      Object.assign(new Error("dup"), { code: "23505" }),
    );
    mocked.select.mockReturnValue(chain([{ id: "schon-da" }]) as never);
    await expect(
      completePronunciationUpload(admin, ticketFor()),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(store.deleteObject).not.toHaveBeenCalledWith(
      `pronunciations/${objectId}`,
    );
  });

  it("räumt die neue Datei auf, wenn die Datenbank scheitert", async () => {
    mocked.transaction.mockRejectedValue(new Error("DB weg"));
    await expect(
      completePronunciationUpload(admin, ticketFor()),
    ).rejects.toThrow("DB weg");
    expect(store.deleteObject).toHaveBeenCalledWith(
      `pronunciations/${objectId}`,
    );
  });
});

describe("deletePronunciation", () => {
  const id = "00000000-0000-4000-8000-000000000077";

  it("verweigert Lehrern das Löschen", async () => {
    await expect(deletePronunciation(teacher, id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });

  it("löscht Eintrag und Datei", async () => {
    mocked.delete.mockReturnValue(
      chain([{ storageKey: "pronunciations/x" }]) as never,
    );
    await deletePronunciation(admin, id);
    expect(store.deleteObject).toHaveBeenCalledWith("pronunciations/x");
  });

  it("meldet „gibt es nicht“ für unbekannte IDs", async () => {
    mocked.delete.mockReturnValue(chain([]) as never);
    await expect(deletePronunciation(admin, id)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("listMissingPronunciations", () => {
  const exerciseRow = {
    id: "e1",
    title: "Erste Wörter",
    type: "SYLLABLE_READING",
    data: {
      words: [{ syllables: ["كَ", "تَ", "بَ"], transliteration: "kataba" }],
    },
    lessonTitle: "Lektion 1",
  };

  it("listet Buchstaben-Texte ohne Aufnahme", async () => {
    mocked.select
      .mockReturnValueOnce(chain([]) as never) // Übungen
      .mockReturnValueOnce(chain([{ text: "ب" }]) as never); // vorhandene Aufnahmen
    const missing = await listMissingPronunciations(admin);
    const texts = missing.map((m) => m.text);
    expect(texts).not.toContain("ب");
    expect(texts).toContain("بَ");
    expect(texts).toContain("ت");
    expect(missing.find((m) => m.text === "ت")?.usedIn).toEqual([
      "Buchstaben-Übersicht",
    ]);
  });

  it("listet auch Silben und Wörter aus Übungen – mit Fundstelle", async () => {
    mocked.select
      .mockReturnValueOnce(chain([exerciseRow]) as never)
      .mockReturnValueOnce(chain([{ text: "كَ" }]) as never);
    const missing = await listMissingPronunciations(admin);
    expect(missing.find((m) => m.text === "كَتَبَ")?.usedIn).toEqual([
      "Übung „Erste Wörter“ (Lektion 1)",
    ]);
    expect(missing.map((m) => m.text)).not.toContain("كَ");
    // „تَ“ kommt in Übung UND Buchstaben-Übersicht vor.
    expect(missing.find((m) => m.text === "تَ")?.usedIn).toHaveLength(2);
  });

  it("zeigt einem Lehrer ohne Kurse keine Übungen (fragt sie gar nicht ab)", async () => {
    mocked.select
      .mockReturnValueOnce(chain([]) as never) // zugewiesene Kurse
      .mockReturnValueOnce(chain([]) as never); // vorhandene Aufnahmen
    const missing = await listMissingPronunciations(teacher);
    expect(missing.every((m) => m.usedIn[0] === "Buchstaben-Übersicht")).toBe(
      true,
    );
    expect(mocked.select).toHaveBeenCalledTimes(2);
  });

  it("ist für Studenten nicht zugänglich", async () => {
    await expect(listMissingPronunciations(student)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});

describe("Umschriften und Ziele (Mehrfach-Upload)", () => {
  const gridRow = {
    id: "e2",
    title: "Tafel",
    type: "READING_GRID",
    data: { cards: [{ text: "ذَهَبَ", transliteration: "dhahaba" }] },
    lessonTitle: "Lektion 2",
  };

  it("liefert zu fehlenden Texten die Umschriften", async () => {
    mocked.select
      .mockReturnValueOnce(chain([gridRow]) as never)
      .mockReturnValueOnce(chain([]) as never);
    const missing = await listMissingPronunciations(admin);
    expect(missing.find((m) => m.text === "ذَهَبَ")?.transliterations).toEqual([
      "dhahaba",
    ]);
    expect(missing.find((m) => m.text === "ب")?.transliterations).toEqual([
      "Bā",
    ]);
  });

  it("Ziele: alle Texte mit „hat schon eine Aufnahme“", async () => {
    mocked.select
      .mockReturnValueOnce(chain([gridRow]) as never)
      .mockReturnValueOnce(chain([{ text: "ذَهَبَ" }]) as never);
    const targets = await listPronunciationTargets(admin);
    expect(targets.find((t) => t.text === "ذَهَبَ")).toMatchObject({
      recorded: true,
      transliterations: ["dhahaba"],
    });
    expect(targets.find((t) => t.text === "بَ")?.recorded).toBe(false);
  });

  it("Ziele nur für den Admin (der als Einziger hochlädt)", async () => {
    await expect(listPronunciationTargets(teacher)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(listPronunciationTargets(null)).rejects.toThrow();
    expect(mocked.select).not.toHaveBeenCalled();
  });
});
