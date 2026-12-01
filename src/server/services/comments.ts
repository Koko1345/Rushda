import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import {
  canComment,
  canDeleteComment,
  canEditComment,
  canModerateThread,
  canReadComments,
  canReport,
  canSeeComment,
  canSeePost,
} from "@/server/auth/post-access";
import { db } from "@/server/db";
import { PG_UNIQUE_VIOLATION, pgErrorCode } from "@/server/db/errors";
import {
  postComments,
  posts,
  teacherProfiles,
  users,
} from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  parseInput,
  requireId,
  ValidationError,
} from "@/server/errors";
import { downloadUrlSeconds } from "@/server/services/material-urls";
import type { UploadRequest } from "@/server/services/materials";
import { notify } from "@/server/services/notifications";
import {
  deleteObject,
  objectKey,
  presignDownload,
  presignUpload,
} from "@/server/storage";
import { acceptUploadedObject, uploadRejected } from "@/server/uploads/accept";
import { createTicket, verifyTicket } from "@/server/uploads/ticket";
import {
  commentBodySchema,
  commentEditWindowMs,
  commentInputSchema,
  type CommentThread,
} from "@/shared/schemas/community";
import { toggleSchema } from "@/shared/schemas/posts";
import {
  checkPostMediaFile,
  materialTypeOf,
  type PostMediaType,
  uploadRules,
} from "@/shared/upload-config";

// Fragen und Kommentare unter Beiträgen (Paket 2). Sofort sichtbar (so
// festgelegt); Antworten eine Ebene tief; Bearbeiten nur 5 Minuten lang.
// Medien (Erklärvideo) nur für Lehrer des Beitrags und Admin – Studenten
// laden nie hoch (CLAUDE.md). Regeln: src/server/auth/post-access.ts.

const postNotFound = "Diesen Beitrag gibt es nicht.";
const commentNotFound = "Diesen Kommentar gibt es nicht.";

/** Spam-Schutz: höchstens so viele Kommentare je Nutzer und Minute. */
export const commentRateLimit = { max: 10, windowMs: 60_000 };

async function loadPostRef(postId: string) {
  requireId(postId, postNotFound);
  const [post] = await db
    .select({
      id: posts.id,
      authorId: posts.authorId,
      status: posts.status,
      hiddenAt: posts.hiddenAt,
    })
    .from(posts)
    .where(eq(posts.id, postId));
  if (!post) throw new NotFoundError(postNotFound);
  return post;
}

async function loadComment(actor: CurrentUser, commentId: string) {
  requireId(commentId, commentNotFound);
  const [comment] = await db
    .select({
      id: postComments.id,
      postId: postComments.postId,
      authorId: postComments.authorId,
      parentId: postComments.parentId,
      createdAt: postComments.createdAt,
      hiddenAt: postComments.hiddenAt,
      mediaStorageKey: postComments.mediaStorageKey,
    })
    .from(postComments)
    .where(eq(postComments.id, commentId));
  if (!comment) throw new NotFoundError(commentNotFound);
  const post = await loadPostRef(comment.postId);
  if (!canSeePost(actor, post) || !canSeeComment(actor, comment)) {
    throw new NotFoundError(commentNotFound);
  }
  return { comment, post };
}

// ── Lesen ────────────────────────────────────────────────────────────────

export async function listComments(
  actor: CurrentUser | null,
  postId: string,
): Promise<CommentThread> {
  const post = await loadPostRef(postId);
  if (!canSeePost(actor, post)) throw new NotFoundError(postNotFound);
  if (!canReadComments(actor, post)) {
    return { comments: [], canComment: false, canAttachMedia: false };
  }
  const rows = await db
    .select({
      id: postComments.id,
      parentId: postComments.parentId,
      authorId: postComments.authorId,
      body: postComments.body,
      mediaStorageKey: postComments.mediaStorageKey,
      mediaMimeType: postComments.mediaMimeType,
      mediaSizeBytes: postComments.mediaSizeBytes,
      isTeacherAnswer: postComments.isTeacherAnswer,
      editedAt: postComments.editedAt,
      hiddenAt: postComments.hiddenAt,
      createdAt: postComments.createdAt,
      authorName: users.name,
      authorRole: users.role,
      channelSlug: teacherProfiles.slug,
    })
    .from(postComments)
    .innerJoin(users, eq(postComments.authorId, users.id))
    .leftJoin(
      teacherProfiles,
      eq(teacherProfiles.userId, postComments.authorId),
    )
    .where(eq(postComments.postId, postId))
    .orderBy(asc(postComments.createdAt));

  const visible = rows.filter((row) => canSeeComment(actor, row));
  const visibleIds = new Set(visible.map((row) => row.id));
  const now = Date.now();
  const moderatesThread = canModerateThread(actor, post);

  const comments = await Promise.all(
    visible
      // Antworten auf ausgeblendete Kommentare verschwinden mit.
      .filter((row) => row.parentId === null || visibleIds.has(row.parentId))
      .map(async (row) => {
        const canEdit = canEditComment(actor, row, commentEditWindowMs, now);
        return {
          id: row.id,
          parentId: row.parentId,
          author: {
            name: row.authorName,
            channelSlug: row.channelSlug,
            isTeacher: row.authorRole !== "STUDENT",
          },
          body: row.body,
          media:
            row.mediaStorageKey && row.mediaMimeType
              ? {
                  url: await presignDownload(row.mediaStorageKey, {
                    contentType: row.mediaMimeType,
                    filename: "antwort",
                    disposition: "inline",
                    expiresInSeconds: downloadUrlSeconds,
                  }),
                  mimeType: row.mediaMimeType,
                  sizeBytes: row.mediaSizeBytes ?? 0,
                }
              : null,
          createdAt: row.createdAt.toISOString(),
          edited: row.editedAt !== null,
          isTeacherAnswer: row.isTeacherAnswer,
          hidden: row.hiddenAt !== null,
          canEdit,
          editableUntil: canEdit
            ? new Date(
                row.createdAt.getTime() + commentEditWindowMs,
              ).toISOString()
            : null,
          canDelete: canDeleteComment(actor, row, post),
          canMarkAnswer: moderatesThread && row.parentId !== null,
          canReport: canReport(actor, row.authorId) && row.hiddenAt === null,
          canAttachMedia: moderatesThread && actor?.id === row.authorId,
        };
      }),
  );
  return {
    comments,
    canComment: canComment(actor, post),
    canAttachMedia: moderatesThread,
  };
}

// ── Schreiben ────────────────────────────────────────────────────────────

export async function createComment(
  actor: CurrentUser | null,
  postId: string,
  input: unknown,
): Promise<{ id: string }> {
  const user = requireUser(actor);
  const data = parseInput(commentInputSchema, input);
  const post = await loadPostRef(postId);
  if (!canSeePost(user, post)) throw new NotFoundError(postNotFound);
  if (!canComment(user, post)) {
    throw new ConflictError(
      "Kommentieren geht erst, wenn der Beitrag veröffentlicht ist.",
    );
  }

  // Antworten nur eine Ebene tief: Eine Antwort auf eine Antwort hängt am
  // ursprünglichen Kommentar.
  let parentId: string | null = null;
  let parentAuthorId: string | null = null;
  if (data.parentId) {
    const { comment: parent } = await loadComment(user, data.parentId);
    if (parent.postId !== postId) {
      throw new ValidationError({ parentId: ["Falscher Beitrag."] });
    }
    parentId = parent.parentId ?? parent.id;
    parentAuthorId = parent.authorId;
  }

  const [recent] = await db
    .select({ value: count() })
    .from(postComments)
    .where(
      and(
        eq(postComments.authorId, user.id),
        gt(
          postComments.createdAt,
          new Date(Date.now() - commentRateLimit.windowMs),
        ),
      ),
    );
  if ((recent?.value ?? 0) >= commentRateLimit.max) {
    throw new ConflictError(
      "Du hast gerade sehr viel geschrieben. Bitte warte einen Moment.",
    );
  }

  const [created] = await db
    .insert(postComments)
    .values({ postId, authorId: user.id, parentId, body: data.body })
    .returning({ id: postComments.id });

  await notify([
    ...(parentAuthorId
      ? [
          {
            userId: parentAuthorId,
            type: "REPLY_TO_MY_COMMENT" as const,
            actorId: user.id,
            postId,
            commentId: created!.id,
          },
        ]
      : []),
    // Der Lehrer des Beitrags – außer er bekommt schon "Antwort auf deinen Kommentar".
    ...(post.authorId !== parentAuthorId
      ? [
          {
            userId: post.authorId,
            type: "COMMENT_ON_MY_POST" as const,
            actorId: user.id,
            postId,
            commentId: created!.id,
          },
        ]
      : []),
  ]);
  return created!;
}

export async function updateComment(
  actor: CurrentUser | null,
  commentId: string,
  body: unknown,
) {
  const user = requireUser(actor);
  const { comment } = await loadComment(user, commentId);
  const value = parseInput(commentBodySchema, body);
  if (!canEditComment(user, comment, commentEditWindowMs)) {
    if (comment.authorId === user.id) {
      throw new ConflictError(
        "Bearbeiten geht nur in den ersten 5 Minuten nach dem Schreiben.",
      );
    }
    throw new ForbiddenError();
  }
  await db
    .update(postComments)
    .set({ body: value, editedAt: new Date() })
    .where(eq(postComments.id, commentId));
}

/** Löscht den Kommentar, seine Antworten und alle angehängten Medien. */
export async function deleteComment(
  actor: CurrentUser | null,
  commentId: string,
): Promise<{ postId: string }> {
  const user = requireUser(actor);
  const { comment, post } = await loadComment(user, commentId);
  if (!canDeleteComment(user, comment, post)) {
    throw new ForbiddenError();
  }
  const withReplies = await db
    .select({ key: postComments.mediaStorageKey })
    .from(postComments)
    .where(
      or(eq(postComments.id, commentId), eq(postComments.parentId, commentId)),
    );
  await db.delete(postComments).where(eq(postComments.id, commentId));
  await deleteMediaObjects(withReplies.map((row) => row.key));
  return { postId: comment.postId };
}

/** Löscht Speicherobjekte (Fehler nur protokollieren). */
export async function deleteMediaObjects(keys: (string | null)[]) {
  for (const key of keys) {
    if (!key) continue;
    await deleteObject(key).catch((error: unknown) => {
      console.error(`Medium ${key} konnte nicht gelöscht werden`, error);
    });
  }
}

export async function setTeacherAnswer(
  actor: CurrentUser | null,
  commentId: string,
  value: unknown,
) {
  const user = requireUser(actor);
  const marked = parseInput(toggleSchema, value);
  const { post } = await loadComment(user, commentId);
  if (!canModerateThread(user, post)) {
    throw new ForbiddenError();
  }
  await db
    .update(postComments)
    .set({ isTeacherAnswer: marked })
    .where(eq(postComments.id, commentId));
}

// ── Medium an einer Lehrer-Antwort ───────────────────────────────────────

const mediaRequestSchema = z.object({
  mimeType: z.string("Dateityp fehlt.").max(100),
  size: z.number("Größe fehlt."),
});

/** Nur der Lehrer des Beitrags (oder Admin) und nur an eigenen Kommentaren. */
async function requireMediaAuthor(user: CurrentUser, commentId: string) {
  const loaded = await loadComment(user, commentId);
  if (
    loaded.comment.authorId !== user.id ||
    !canModerateThread(user, loaded.post)
  ) {
    throw new ForbiddenError(
      "Videos, Bilder und Audio können nur Lehrer an ihre Antworten hängen.",
    );
  }
  return loaded;
}

export async function requestCommentMediaUpload(
  actor: CurrentUser | null,
  commentId: string,
  input: unknown,
): Promise<UploadRequest> {
  const user = requireUser(actor);
  await requireMediaAuthor(user, commentId);
  const data = parseInput(mediaRequestSchema, input);
  const checked = checkPostMediaFile(data);
  if (!checked.ok) {
    throw new ValidationError({ file: [checked.message] }, checked.message);
  }
  const objectId = randomUUID();
  const uploadUrl = await presignUpload(
    objectKey("pending", objectId),
    { contentType: checked.mimeType, size: data.size },
    15 * 60,
  );
  const ticket = createTicket({
    objectId,
    target: { kind: "comment", commentId },
    userId: user.id,
    mimeType: checked.mimeType,
    size: data.size,
    filename: "antwort",
    expiresAt: Date.now() + 6 * 60 * 60 * 1000,
  });
  return { uploadUrl, ticket, contentType: checked.mimeType };
}

export async function completeCommentMediaUpload(
  actor: CurrentUser | null,
  token: unknown,
) {
  const user = requireUser(actor);
  const ticket = typeof token === "string" ? verifyTicket(token) : null;
  if (!ticket) {
    throw uploadRejected(
      "Der Upload ist abgelaufen oder ungültig. Bitte versuche es erneut.",
    );
  }
  if (ticket.userId !== user.id) throw new ForbiddenError();
  if (ticket.target.kind !== "comment") {
    throw uploadRejected("Dieser Upload gehört nicht zu einem Kommentar.");
  }
  const { comment } = await requireMediaAuthor(user, ticket.target.commentId);
  const type = materialTypeOf(ticket.mimeType) as PostMediaType;
  const { finalKey, size } = await acceptUploadedObject(
    ticket,
    "posts",
    uploadRules[type].maxBytes,
  );
  try {
    await db
      .update(postComments)
      .set({
        mediaStorageKey: finalKey,
        mediaMimeType: ticket.mimeType,
        mediaSizeBytes: size,
      })
      .where(eq(postComments.id, comment.id));
  } catch (error) {
    if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
      throw new ConflictError("Diese Datei wurde bereits gespeichert.");
    }
    await deleteObject(finalKey).catch(() => {});
    throw error;
  }
  if (comment.mediaStorageKey && comment.mediaStorageKey !== finalKey) {
    await deleteMediaObjects([comment.mediaStorageKey]);
  }
}

/** Anzahl sichtbarer Kommentare je Beitrag (für Feed-Karten). */
export async function commentCounts(postIds: string[]) {
  if (postIds.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ postId: postComments.postId, value: count() })
    .from(postComments)
    .where(
      and(
        inArray(postComments.postId, postIds),
        // In SQL ist "= NULL" nie wahr – es braucht IS NULL.
        isNull(postComments.hiddenAt),
      ),
    )
    .groupBy(postComments.postId);
  return new Map(rows.map((row) => [row.postId, row.value]));
}
