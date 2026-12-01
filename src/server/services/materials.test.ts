import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import { requireLessonEditor } from "@/server/services/lessons";
import {
  completeUpload,
  deleteMaterial,
  requestUpload,
} from "@/server/services/materials";
import * as storage from "@/server/storage";
import { createTicket, verifyTicket } from "@/server/uploads/ticket";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/env", () => ({
  env: { BETTER_AUTH_SECRET: "x".repeat(40) },
}));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), delete: vi.fn() },
}));
// Die Bearbeitungsrechte für Lektionen sind in lessons.test.ts getestet –
// hier nur: "darf" oder "darf nicht".
vi.mock("@/server/services/lessons", () => ({
  requireLessonEditor: vi.fn(),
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
const editorCheck = vi.mocked(requireLessonEditor);

const teacher: CurrentUser = {
  id: "teacher-1",
  name: "Lehrerin",
  email: "l@example.com",
  role: "TEACHER",
};
const lessonId = "00000000-0000-4000-8000-000000000101";
const objectId = "00000000-0000-4000-8000-0000000000ff";
const pdfStart = new TextEncoder().encode("%PDF-1.7\n");
const exeStart = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03]);

const ticketFor = (
  overrides: Partial<Parameters<typeof createTicket>[0]> = {},
) =>
  createTicket({
    objectId,
    target: { kind: "material", lessonId },
    userId: teacher.id,
    mimeType: "application/pdf",
    size: 1000,
    filename: "skript.pdf",
    expiresAt: Date.now() + 60_000,
    ...overrides,
  });

beforeEach(() => {
  vi.clearAllMocks();
  editorCheck.mockResolvedValue({ courseId: "c1", slug: "l1" });
});

describe("requestUpload", () => {
  const valid = {
    lessonId,
    filename: "C:\\fakepath\\skript.pdf",
    mimeType: "application/pdf",
    size: 1000,
  };

  it("verlangt eine Anmeldung", async () => {
    await expect(requestUpload(null, valid)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it("verweigert, wenn der Nutzer die Lektion nicht bearbeiten darf (z. B. Student)", async () => {
    editorCheck.mockRejectedValue(new NotFoundError("gibt es nicht"));
    await expect(requestUpload(teacher, valid)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(store.presignUpload).not.toHaveBeenCalled();
  });

  it.each([
    ["SVG", { mimeType: "image/svg+xml" }],
    ["HTML", { mimeType: "text/html" }],
    ["Programm", { mimeType: "application/x-msdownload" }],
    ["zu großes PDF", { size: 50 * 1024 * 1024 + 1 }],
    ["leere Datei", { size: 0 }],
  ])("lehnt %s vor dem Upload ab", async (_label, change) => {
    await expect(
      requestUpload(teacher, { ...valid, ...change }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(store.presignUpload).not.toHaveBeenCalled();
  });

  it("gibt URL und signiertes Ticket aus – Schlüssel ist eine zufällige ID", async () => {
    const result = await requestUpload(teacher, {
      ...valid,
      mimeType: "audio/mp3",
      filename: "lektion.mp3",
    });
    expect(result.contentType).toBe("audio/mpeg");
    const [key, file] = store.presignUpload.mock.calls[0]!;
    expect(key).toMatch(/^pending\/[0-9a-f-]{36}$/);
    expect(key).not.toContain("lektion");
    expect(file).toEqual({ contentType: "audio/mpeg", size: 1000 });

    const ticket = verifyTicket(result.ticket);
    expect(ticket).toMatchObject({
      target: { kind: "material", lessonId },
      userId: teacher.id,
      mimeType: "audio/mpeg",
      filename: "lektion.mp3",
    });
  });

  it("entfernt Pfadangaben aus dem Dateinamen", async () => {
    const result = await requestUpload(teacher, valid);
    expect(verifyTicket(result.ticket)?.filename).toBe("skript.pdf");
  });
});

describe("completeUpload", () => {
  it("lehnt ein ungültiges Ticket ab", async () => {
    await expect(completeUpload(teacher, "gefälscht")).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(store.headObject).not.toHaveBeenCalled();
  });

  it("lehnt das Ticket eines anderen Nutzers ab", async () => {
    await expect(
      completeUpload(teacher, ticketFor({ userId: "jemand-anderes" })),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("prüft die Rechte erneut (z. B. Lehrer inzwischen entfernt)", async () => {
    editorCheck.mockRejectedValue(new NotFoundError("gibt es nicht"));
    await expect(completeUpload(teacher, ticketFor())).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(store.headObject).not.toHaveBeenCalled();
  });

  it("meldet einen Upload, der nie angekommen ist", async () => {
    store.headObject.mockResolvedValue(null);
    await expect(completeUpload(teacher, ticketFor())).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("lehnt eine abweichende Größe ab und löscht das Objekt", async () => {
    store.headObject.mockResolvedValue({ size: 999_999 });
    await expect(completeUpload(teacher, ticketFor())).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(store.deleteObject).toHaveBeenCalledWith(`pending/${objectId}`);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("lehnt eine in .pdf umbenannte .exe ab und löscht sie (Roadmap Phase 3)", async () => {
    store.headObject.mockResolvedValue({ size: 1000 });
    store.readObjectStart.mockResolvedValue(exeStart);
    const error = await completeUpload(teacher, ticketFor()).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as Error).message).toContain("passt nicht");
    expect(store.deleteObject).toHaveBeenCalledWith(`pending/${objectId}`);
    expect(store.copyObject).not.toHaveBeenCalled();
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("übernimmt eine echte Datei: verschieben, dann Eintrag anlegen", async () => {
    store.headObject.mockResolvedValue({ size: 1000 });
    store.readObjectStart.mockResolvedValue(pdfStart);
    mocked.select.mockReturnValue(chain([{ value: null }]) as never);
    const insertChain = chain([{ id: "m1" }]);
    mocked.insert.mockReturnValue(insertChain as never);

    await expect(completeUpload(teacher, ticketFor())).resolves.toEqual({
      id: "m1",
    });
    expect(store.copyObject).toHaveBeenCalledWith(
      `pending/${objectId}`,
      `materials/${objectId}`,
    );
    expect(store.deleteObject).toHaveBeenCalledWith(`pending/${objectId}`);
    expect(insertChain.values).toHaveBeenCalledWith(
      expect.objectContaining({
        lessonId,
        type: "PDF",
        storageKey: `materials/${objectId}`,
        mimeType: "application/pdf",
        sizeBytes: 1000,
        uploadedById: teacher.id,
        originalFilename: "skript.pdf",
      }),
    );
  });

  it("räumt die Datei auf, wenn der Datenbank-Eintrag scheitert", async () => {
    store.headObject.mockResolvedValue({ size: 1000 });
    store.readObjectStart.mockResolvedValue(pdfStart);
    mocked.select.mockReturnValue(chain([{ value: null }]) as never);
    const insertChain = chain([]);
    insertChain.returning = vi.fn(() =>
      Promise.reject(new Error("Datenbank weg")),
    );
    mocked.insert.mockReturnValue(insertChain as never);

    await expect(completeUpload(teacher, ticketFor())).rejects.toThrow(
      "Datenbank weg",
    );
    expect(store.deleteObject).toHaveBeenCalledWith(`materials/${objectId}`);
  });
});

describe("deleteMaterial", () => {
  const materialId = "00000000-0000-4000-8000-0000000000aa";

  it("löscht Eintrag UND Datei im Speicher", async () => {
    mocked.select.mockReturnValue(
      chain([
        { id: materialId, lessonId, storageKey: `materials/${objectId}` },
      ]) as never,
    );
    mocked.delete.mockReturnValue(chain([]) as never);
    await deleteMaterial(teacher, materialId);
    expect(mocked.delete).toHaveBeenCalled();
    expect(store.deleteObject).toHaveBeenCalledWith(`materials/${objectId}`);
  });

  it("verweigert fremden Lehrern das Löschen (ohne zu verraten, dass es die Datei gibt)", async () => {
    mocked.select.mockReturnValue(
      chain([
        { id: materialId, lessonId, storageKey: `materials/${objectId}` },
      ]) as never,
    );
    editorCheck.mockRejectedValue(new NotFoundError("Kurs gibt es nicht"));
    await expect(deleteMaterial(teacher, materialId)).rejects.toThrow(
      "Diese Datei gibt es nicht.",
    );
    expect(mocked.delete).not.toHaveBeenCalled();
    expect(store.deleteObject).not.toHaveBeenCalled();
  });
});

describe("completeUpload mit fremdem Ziel", () => {
  it("nimmt kein Aussprache-Ticket als Lektionsdatei an", async () => {
    const token = ticketFor({ target: { kind: "pronunciation", text: "بَ" } });
    await expect(completeUpload(teacher, token)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(store.headObject).not.toHaveBeenCalled();
    expect(editorCheck).not.toHaveBeenCalled();
  });
});
