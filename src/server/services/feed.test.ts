import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { NotFoundError, UnauthenticatedError } from "@/server/errors";
import {
  decodeCursor,
  encodeCursor,
  getFeed,
  getPost,
  setHelpful,
} from "@/server/services/feed";
import * as storage from "@/server/storage";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/env", () => ({
  env: { BETTER_AUTH_SECRET: "x".repeat(40) },
}));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/server/services/catalog", () => ({
  getAssignedCourseIds: vi.fn(async () => new Set()),
}));
vi.mock("@/server/storage", () => ({
  presignDownload: vi.fn(async () => "http://storage/video?X-Amz-Signature=1"),
}));

const mocked = vi.mocked(db);
const store = vi.mocked(storage);

const student: CurrentUser = {
  id: "student-1",
  name: "S",
  email: "s@example.com",
  role: "STUDENT",
};
const postId = "00000000-0000-4000-8000-000000000501";

const row = (change: Record<string, unknown> = {}) => ({
  id: postId,
  authorId: "lehrerin",
  type: "VIDEO",
  title: "Die Shadda",
  body: "Geheimer Text",
  status: "PUBLISHED",
  publishedAt: new Date("2026-10-08T10:00:00Z"),
  createdAt: new Date("2026-10-08T09:00:00Z"),
  hiddenAt: null,
  lessonId: null,
  mediaStorageKey: "posts/abc",
  mediaMimeType: "video/mp4",
  mediaSizeBytes: 1000,
  author: { name: "Lehrerin", slug: "lehrerin" },
  section: { slug: "arabisch-lesen", title: "Arabisch lesen" },
  ...change,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocked.select.mockReset();
  mocked.select.mockReturnValue(chain([]) as never);
});

describe("Cursor", () => {
  it("übersteht den Hin- und Rückweg", () => {
    const date = new Date("2026-10-08T10:00:00.000Z");
    expect(decodeCursor(encodeCursor(date, postId))).toEqual({
      publishedAt: date,
      id: postId,
    });
  });

  it.each(["", "kaputt", Buffer.from("x|y|z").toString("base64url")])(
    "ignoriert Unsinn %j",
    (cursor) => {
      expect(decodeCursor(cursor)).toBeNull();
    },
  );
});

describe("getFeed", () => {
  it("gibt Besuchern nur die Vorschau – ohne Text, Medium und Signatur", async () => {
    mocked.select.mockReturnValueOnce(chain([row()]) as never);
    const page = await getFeed(null, { kind: "all" });
    expect(page.teaser).toBe(true);
    expect(page.nextCursor).toBeNull();
    expect(page.posts[0]).toMatchObject({
      title: "Die Shadda",
      full: false,
      body: null,
      media: null,
    });
    expect(JSON.stringify(page)).not.toContain("Geheimer Text");
    expect(store.presignDownload).not.toHaveBeenCalled();
  });

  it("gibt Angemeldeten Text und signiertes Medium", async () => {
    mocked.select.mockReturnValueOnce(chain([row()]) as never);
    const page = await getFeed(student, { kind: "all" });
    expect(page.posts[0]).toMatchObject({
      full: true,
      body: "Geheimer Text",
      media: { mimeType: "video/mp4" },
    });
  });

  it("liefert einen Cursor, wenn es mehr gibt", async () => {
    const rows = Array.from({ length: 11 }, (_, i) =>
      row({
        id: `00000000-0000-4000-8000-0000000005${String(i).padStart(2, "0")}`,
      }),
    );
    mocked.select.mockReturnValueOnce(chain(rows) as never);
    const page = await getFeed(student, { kind: "all" });
    expect(page.posts).toHaveLength(10);
    expect(decodeCursor(page.nextCursor)?.id).toBe(rows[9]!.id);
  });

  it("zeigt Besuchern bei „Gefolgt“ nichts", async () => {
    const page = await getFeed(null, { kind: "following" });
    expect(page.posts).toEqual([]);
    expect(mocked.select).not.toHaveBeenCalled();
  });
});

describe("getPost", () => {
  it("verbirgt fremde Entwürfe", async () => {
    mocked.select.mockReturnValueOnce(
      chain([row({ status: "DRAFT" })]) as never,
    );
    await expect(getPost(student, postId)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("verbirgt ausgeblendete Beiträge", async () => {
    mocked.select.mockReturnValueOnce(
      chain([row({ hiddenAt: new Date() })]) as never,
    );
    await expect(getPost(null, postId)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("setHelpful", () => {
  it("verlangt eine Anmeldung", async () => {
    await expect(setHelpful(null, postId, true)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it("geht nicht bei Entwürfen", async () => {
    mocked.select.mockReturnValueOnce(
      chain([{ authorId: "x", status: "DRAFT", hiddenAt: null }]) as never,
    );
    await expect(setHelpful(student, postId, true)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("ist idempotent (ON CONFLICT DO NOTHING)", async () => {
    mocked.select.mockReturnValueOnce(
      chain([{ authorId: "x", status: "PUBLISHED", hiddenAt: null }]) as never,
    );
    const insert = chain(undefined);
    mocked.insert.mockReturnValue(insert as never);
    await setHelpful(student, postId, true);
    expect(insert.onConflictDoNothing).toHaveBeenCalled();
  });
});
