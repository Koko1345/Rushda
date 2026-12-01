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
  completePostMediaUpload,
  createPost,
  deletePost,
  setPostHidden,
  setPostPublished,
  updatePost,
} from "@/server/services/posts";
import { teacherSectionIds } from "@/server/services/teacher-profiles";
import * as storage from "@/server/storage";
import { createTicket } from "@/server/uploads/ticket";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/env", () => ({
  env: { BETTER_AUTH_SECRET: "x".repeat(40) },
}));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/server/services/teacher-profiles", () => ({
  ensureTeacherProfile: vi.fn(async () => ({ slug: "lehrerin", bio: "" })),
  teacherSectionIds: vi.fn(async () => new Set(["arabisch"])),
}));
vi.mock("@/server/services/catalog", () => ({
  getAssignedCourseIds: vi.fn(async () => new Set()),
}));
vi.mock("@/server/storage", () => ({
  objectKey: (area: string, id: string) => `${area}/${id}`,
  presignUpload: vi.fn(async () => "http://storage/upload"),
  presignDownload: vi.fn(async () => "http://storage/download"),
  headObject: vi.fn(),
  readObjectStart: vi.fn(),
  copyObject: vi.fn(),
  deleteObject: vi.fn(async () => {}),
}));

const mocked = vi.mocked(db);
const store = vi.mocked(storage);
function queueSelect(...results: unknown[]) {
  for (const result of results) {
    mocked.select.mockReturnValueOnce(chain(result) as never);
  }
}

const user = (role: CurrentUser["role"], id: string = role): CurrentUser => ({
  id,
  name: role,
  email: `${id}@example.com`,
  role,
});
const admin = user("ADMIN");
const author = user("TEACHER", "lehrerin");
const otherTeacher = user("TEACHER", "anderer");
const student = user("STUDENT");

const sectionId = "00000000-0000-4000-8000-0000000000a1";
const postId = "00000000-0000-4000-8000-000000000501";

const postRow = (change: Record<string, unknown> = {}) => ({
  id: postId,
  authorId: author.id,
  sectionId,
  lessonId: null,
  type: "TEXT",
  title: "Titel",
  body: "",
  mediaStorageKey: null,
  mediaMimeType: null,
  mediaSizeBytes: null,
  poll: null,
  status: "DRAFT",
  publishedAt: null,
  hiddenAt: null,
  hiddenReason: null,
  ...change,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocked.select.mockReset();
  // Zusätzliche Abfragen (Benachrichtigungen, Kommentar-Medien …) → leer.
  mocked.select.mockReturnValue(chain([]) as never);
  mocked.insert.mockReturnValue(chain(undefined) as never);
  mocked.update.mockReturnValue(chain([{ authorId: author.id }]) as never);
  vi.mocked(teacherSectionIds).mockResolvedValue(new Set([sectionId]));
});

describe("createPost", () => {
  const input = { sectionId, title: "Die Shadda", body: "Text" };

  it("verlangt eine Anmeldung", async () => {
    await expect(createPost(null, input)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it("verweigert Studenten das Veröffentlichen", async () => {
    await expect(createPost(student, input)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("verweigert Lehrern Bereiche ohne eigenen Kurs", async () => {
    vi.mocked(teacherSectionIds).mockResolvedValue(new Set());
    queueSelect([{ id: sectionId }]);
    const error = await createPost(author, input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors.sectionId?.[0]).toMatch(
      /nur in Bereichen, in denen du einen Kurs hast/,
    );
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("legt einen Entwurf an (noch nicht sichtbar)", async () => {
    queueSelect([{ id: sectionId }]);
    const insert = chain([{ id: postId }]);
    mocked.insert.mockReturnValue(insert as never);
    await expect(createPost(author, input)).resolves.toEqual({ id: postId });
    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({ authorId: author.id, status: "DRAFT" }),
    );
  });
});

describe("Bearbeiten fremder Beiträge", () => {
  it("verrät fremde Entwürfe nicht („gibt es nicht“)", async () => {
    queueSelect([postRow()]);
    await expect(
      updatePost(otherTeacher, postId, { sectionId, title: "x" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("verweigert das Bearbeiten fremder veröffentlichter Beiträge", async () => {
    queueSelect([postRow({ status: "PUBLISHED", body: "Text" })]);
    await expect(deletePost(otherTeacher, postId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });

  it("erlaubt dem Admin das Löschen – samt Medium im Speicher", async () => {
    queueSelect([postRow({ mediaStorageKey: "posts/abc" })]);
    mocked.delete.mockReturnValue(chain(undefined) as never);
    await deletePost(admin, postId);
    expect(store.deleteObject).toHaveBeenCalledWith("posts/abc");
  });
});

describe("setPostPublished", () => {
  it("veröffentlicht keinen leeren Beitrag (ohne Text und Medium)", async () => {
    queueSelect([postRow({ body: "  " })]);
    await expect(setPostPublished(author, postId, true)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("veröffentlicht sofort – ohne Freigabe (so festgelegt)", async () => {
    queueSelect([postRow({ body: "Text" })]);
    const update = chain(undefined);
    mocked.update.mockReturnValueOnce(update as never);
    await setPostPublished(author, postId, true);
    expect(update.set).toHaveBeenCalledWith(
      expect.objectContaining({ status: "PUBLISHED" }),
    );
  });
});

describe("setPostHidden (Moderation)", () => {
  it("ist nur dem Admin erlaubt – auch nicht dem Verfasser", async () => {
    await expect(
      setPostHidden(author, postId, { hidden: true }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("blendet mit Grund aus", async () => {
    queueSelect([postRow({ status: "PUBLISHED" })]);
    const update = chain([{ authorId: author.id }]);
    mocked.update.mockReturnValueOnce(update as never);
    await setPostHidden(admin, postId, { hidden: true, reason: "Fehler" });
    expect(update.set).toHaveBeenCalledWith(
      expect.objectContaining({ hiddenReason: "Fehler", hiddenById: admin.id }),
    );
  });
});

describe("completePostMediaUpload", () => {
  it("nimmt kein Ticket für eine Lektionsdatei an", async () => {
    const token = createTicket({
      objectId: "00000000-0000-4000-8000-0000000000ff",
      target: { kind: "material", lessonId: postId },
      userId: author.id,
      mimeType: "video/mp4",
      size: 100,
      filename: "x",
      expiresAt: Date.now() + 60_000,
    });
    await expect(completePostMediaUpload(author, token)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(store.headObject).not.toHaveBeenCalled();
  });

  it("lehnt ein Programm ab, das sich als Video ausgibt", async () => {
    const token = createTicket({
      objectId: "00000000-0000-4000-8000-0000000000ff",
      target: { kind: "post", postId },
      userId: author.id,
      mimeType: "video/mp4",
      size: 100,
      filename: "x",
      expiresAt: Date.now() + 60_000,
    });
    queueSelect([postRow()]);
    store.headObject.mockResolvedValue({ size: 100 });
    store.readObjectStart.mockResolvedValue(new Uint8Array([0x4d, 0x5a, 0x90]));
    await expect(completePostMediaUpload(author, token)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(store.copyObject).not.toHaveBeenCalled();
    expect(mocked.update).not.toHaveBeenCalled();
  });
});
