import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ConflictError,
  ForbiddenError,
  UnauthenticatedError,
} from "@/server/errors";
import {
  createComment,
  deleteComment,
  listComments,
  requestCommentMediaUpload,
  updateComment,
} from "@/server/services/comments";
import { notify } from "@/server/services/notifications";
import * as storage from "@/server/storage";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/env", () => ({
  env: { BETTER_AUTH_SECRET: "x".repeat(40) },
}));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/server/services/notifications", () => ({ notify: vi.fn() }));
vi.mock("@/server/storage", () => ({
  objectKey: (area: string, id: string) => `${area}/${id}`,
  presignUpload: vi.fn(async () => "http://storage/upload"),
  presignDownload: vi.fn(async () => "http://storage/download"),
  deleteObject: vi.fn(async () => {}),
}));

const mocked = vi.mocked(db);
const store = vi.mocked(storage);
function queueSelect(...results: unknown[]) {
  for (const result of results) {
    mocked.select.mockReturnValueOnce(chain(result) as never);
  }
}

const user = (role: CurrentUser["role"], id: string): CurrentUser => ({
  id,
  name: id,
  email: `${id}@example.com`,
  role,
});
const teacher = user("TEACHER", "lehrerin");
const student = user("STUDENT", "studentin");
const otherStudent = user("STUDENT", "andere");

const postId = "00000000-0000-4000-8000-000000000501";
const commentId = "00000000-0000-4000-8000-000000000601";
const replyId = "00000000-0000-4000-8000-000000000602";

const publicPost = {
  id: postId,
  authorId: teacher.id,
  status: "PUBLISHED",
  hiddenAt: null,
};
const commentRow = (change: Record<string, unknown> = {}) => ({
  id: commentId,
  postId,
  authorId: student.id,
  parentId: null,
  createdAt: new Date(),
  hiddenAt: null,
  mediaStorageKey: null,
  ...change,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocked.select.mockReset();
  mocked.select.mockReturnValue(chain([]) as never);
});

describe("createComment", () => {
  it("verlangt eine Anmeldung", async () => {
    await expect(
      createComment(null, postId, { body: "Frage" }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("geht nicht bei Entwürfen", async () => {
    queueSelect([{ ...publicPost, status: "DRAFT" }]);
    await expect(
      createComment(teacher, postId, { body: "x" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("bremst Spam: höchstens 10 Kommentare pro Minute", async () => {
    queueSelect([publicPost], [{ value: 10 }]);
    await expect(
      createComment(student, postId, { body: "noch einer" }),
    ).rejects.toThrow(/warte einen Moment/);
    expect(mocked.insert).not.toHaveBeenCalled();
  });

  it("hängt Antworten auf Antworten an den Ursprungskommentar und benachrichtigt", async () => {
    queueSelect(
      [publicPost],
      // Elternkommentar ist selbst eine Antwort auf commentId
      [
        commentRow({
          id: replyId,
          parentId: commentId,
          authorId: otherStudent.id,
        }),
      ],
      [publicPost],
      [{ value: 0 }],
    );
    const insert = chain([{ id: "neu" }]);
    mocked.insert.mockReturnValue(insert as never);
    await createComment(student, postId, { body: "Danke!", parentId: replyId });
    expect(insert.values).toHaveBeenCalledWith(
      expect.objectContaining({ parentId: commentId }),
    );
    expect(vi.mocked(notify)).toHaveBeenCalledWith([
      expect.objectContaining({
        userId: otherStudent.id,
        type: "REPLY_TO_MY_COMMENT",
      }),
      expect.objectContaining({
        userId: teacher.id,
        type: "COMMENT_ON_MY_POST",
      }),
    ]);
  });
});

describe("updateComment", () => {
  it("erlaubt Bearbeiten nur in den ersten 5 Minuten", async () => {
    queueSelect(
      [commentRow({ createdAt: new Date(Date.now() - 6 * 60_000) })],
      [publicPost],
    );
    await expect(updateComment(student, commentId, "neu")).rejects.toThrow(
      /ersten 5 Minuten/,
    );
    expect(mocked.update).not.toHaveBeenCalled();
  });

  it("verweigert das Bearbeiten fremder Kommentare", async () => {
    queueSelect([commentRow()], [publicPost]);
    await expect(
      updateComment(otherStudent, commentId, "neu"),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("speichert innerhalb der Frist mit Vermerk „bearbeitet“", async () => {
    queueSelect([commentRow()], [publicPost]);
    const update = chain(undefined);
    mocked.update.mockReturnValue(update as never);
    await updateComment(student, commentId, "korrigiert");
    expect(update.set).toHaveBeenCalledWith(
      expect.objectContaining({
        body: "korrigiert",
        editedAt: expect.any(Date),
      }),
    );
  });
});

describe("deleteComment", () => {
  it("verweigert anderen Studenten das Löschen", async () => {
    queueSelect([commentRow()], [publicPost]);
    await expect(deleteComment(otherStudent, commentId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(mocked.delete).not.toHaveBeenCalled();
  });

  it("lässt den Lehrer des Beitrags löschen – samt Medien der Antworten", async () => {
    queueSelect(
      [commentRow()],
      [publicPost],
      [{ key: null }, { key: "posts/video" }],
    );
    mocked.delete.mockReturnValue(chain(undefined) as never);
    await deleteComment(teacher, commentId);
    expect(store.deleteObject).toHaveBeenCalledWith("posts/video");
  });
});

describe("Medien an Kommentaren", () => {
  it("Studenten laden nie hoch – auch nicht an eigenen Kommentaren (CLAUDE.md)", async () => {
    queueSelect([commentRow()], [publicPost]);
    await expect(
      requestCommentMediaUpload(student, commentId, {
        mimeType: "video/mp4",
        size: 1000,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(store.presignUpload).not.toHaveBeenCalled();
  });

  it("erlaubt dem Lehrer des Beitrags ein Video an seiner Antwort", async () => {
    queueSelect([commentRow({ authorId: teacher.id })], [publicPost]);
    const result = await requestCommentMediaUpload(teacher, commentId, {
      mimeType: "video/mp4",
      size: 1000,
    });
    expect(result.contentType).toBe("video/mp4");
  });

  it("verweigert anderen Lehrern Medien unter fremden Beiträgen", async () => {
    const other = user("TEACHER", "anderer");
    queueSelect([commentRow({ authorId: other.id })], [publicPost]);
    await expect(
      requestCommentMediaUpload(other, commentId, {
        mimeType: "video/mp4",
        size: 1000,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("listComments", () => {
  it("zeigt Besuchern keine Kommentare", async () => {
    queueSelect([publicPost]);
    await expect(listComments(null, postId)).resolves.toEqual({
      comments: [],
      canComment: false,
      canAttachMedia: false,
    });
  });

  it("blendet Ausgeblendetes für andere aus – samt Antworten", async () => {
    const base = {
      body: "x",
      mediaStorageKey: null,
      mediaMimeType: null,
      mediaSizeBytes: null,
      isTeacherAnswer: false,
      editedAt: null,
      createdAt: new Date(),
      authorName: "A",
      authorRole: "STUDENT",
      channelSlug: null,
    };
    queueSelect(
      [publicPost],
      [
        {
          ...base,
          id: commentId,
          parentId: null,
          authorId: otherStudent.id,
          hiddenAt: new Date(),
        },
        {
          ...base,
          id: replyId,
          parentId: commentId,
          authorId: student.id,
          hiddenAt: null,
        },
      ],
    );
    const thread = await listComments(student, postId);
    expect(thread.comments).toEqual([]);
    expect(thread.canComment).toBe(true);
    expect(thread.canAttachMedia).toBe(false);
  });
});
