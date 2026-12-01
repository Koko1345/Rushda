import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { canViewLesson } from "@/server/auth/content-access";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import {
  canEditPost,
  canModeratePosts,
  canPostInSection,
  canSeePost,
  canWritePosts,
} from "@/server/auth/post-access";
import { db } from "@/server/db";
import { PG_UNIQUE_VIOLATION, pgErrorCode } from "@/server/db/errors";
import {
  courses,
  lessons,
  postComments,
  postPollAnswers,
  posts,
  reports,
  sections,
  users,
} from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  parseInput,
  parseInputWithPaths,
  requireId,
  ValidationError,
} from "@/server/errors";
import { getAssignedCourseIds } from "@/server/services/catalog";
import { deleteMediaObjects } from "@/server/services/comments";
import { downloadUrlSeconds } from "@/server/services/material-urls";
import { notifyFollowersOfNewPost } from "@/server/services/notifications";
import { hideContent } from "@/server/services/reports";
import type { UploadRequest } from "@/server/services/materials";
import {
  ensureTeacherProfile,
  teacherSectionIds,
} from "@/server/services/teacher-profiles";
import {
  deleteObject,
  objectKey,
  presignDownload,
  presignUpload,
} from "@/server/storage";
import { acceptUploadedObject, uploadRejected } from "@/server/uploads/accept";
import { createTicket, verifyTicket } from "@/server/uploads/ticket";
import { type Poll, pollSchema } from "@/shared/schemas/community";
import { postInputSchema, toggleSchema } from "@/shared/schemas/posts";
import {
  checkPostMediaFile,
  materialTypeOf,
  type PostMediaType,
  uploadRules,
} from "@/shared/upload-config";

// Beiträge im Lern-Feed – Seite der Verfasser und der Moderation.
// Veröffentlichen dürfen Lehrer (nur in Bereichen mit eigenem Kurs) und Admin;
// veröffentlichte Beiträge erscheinen SOFORT (so freigegeben). Der Admin kann
// jeden Beitrag ausblenden. Regeln: src/server/auth/post-access.ts.

const postNotFound = "Diesen Beitrag gibt es nicht.";
const uploadUrlSeconds = 15 * 60;
const ticketMilliseconds = 6 * 60 * 60 * 1000;

const postColumns = {
  id: posts.id,
  authorId: posts.authorId,
  sectionId: posts.sectionId,
  lessonId: posts.lessonId,
  type: posts.type,
  title: posts.title,
  body: posts.body,
  mediaStorageKey: posts.mediaStorageKey,
  mediaMimeType: posts.mediaMimeType,
  mediaSizeBytes: posts.mediaSizeBytes,
  poll: posts.poll,
  status: posts.status,
  publishedAt: posts.publishedAt,
  hiddenAt: posts.hiddenAt,
  hiddenReason: posts.hiddenReason,
};

async function loadPost(postId: string) {
  requireId(postId, postNotFound);
  const [post] = await db
    .select(postColumns)
    .from(posts)
    .where(eq(posts.id, postId));
  if (!post) {
    throw new NotFoundError(postNotFound);
  }
  return post;
}

/** Lädt einen Beitrag und prüft, ob `actor` ihn bearbeiten darf. */
async function requirePostEditor(actor: CurrentUser | null, postId: string) {
  const user = requireUser(actor);
  const post = await loadPost(postId);
  if (!canSeePost(user, post)) {
    // Nicht verraten, dass es Entwürfe anderer gibt.
    throw new NotFoundError(postNotFound);
  }
  if (!canEditPost(user, post)) {
    throw new ForbiddenError();
  }
  return { user, post };
}

/** Prüft Bereich (darf hier posten?) und optional verknüpfte Lektion. */
async function validateTarget(
  user: CurrentUser,
  sectionId: string,
  lessonId: string | null,
) {
  const [section] = await db
    .select({ id: sections.id })
    .from(sections)
    .where(eq(sections.id, sectionId));
  if (!section) {
    throw new ValidationError({ sectionId: ["Diesen Bereich gibt es nicht."] });
  }
  if (!canPostInSection(user, sectionId, await teacherSectionIds(user))) {
    throw new ValidationError({
      sectionId: [
        "In diesem Bereich darfst du nicht veröffentlichen – nur in Bereichen, in denen du einen Kurs hast.",
      ],
    });
  }
  if (lessonId === null) {
    return;
  }
  const [lesson] = await db
    .select({
      published: lessons.published,
      freePreview: lessons.freePreview,
      course: {
        id: courses.id,
        published: courses.published,
        sectionId: courses.sectionId,
      },
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(eq(lessons.id, lessonId));
  const assigned = await getAssignedCourseIds(user);
  if (!lesson || !canViewLesson(user, lesson.course, lesson, assigned)) {
    throw new ValidationError({ lessonId: ["Diese Lektion gibt es nicht."] });
  }
  if (lesson.course.sectionId !== sectionId) {
    throw new ValidationError({
      lessonId: ["Die Lektion gehört nicht zum gewählten Bereich."],
    });
  }
}

// ── Schreiben ────────────────────────────────────────────────────────────

/** Neuer Beitrag – zunächst als Entwurf (nur für den Verfasser sichtbar). */
export async function createPost(
  actor: CurrentUser | null,
  input: unknown,
): Promise<{ id: string }> {
  const user = requireUser(actor);
  if (!canWritePosts(user)) {
    throw new ForbiddenError();
  }
  const data = parseInput(postInputSchema, input);
  await validateTarget(user, data.sectionId, data.lessonId);
  await ensureTeacherProfile(user);
  const [created] = await db
    .insert(posts)
    .values({ ...data, authorId: user.id, status: "DRAFT" })
    .returning({ id: posts.id });
  return created!;
}

export async function updatePost(
  actor: CurrentUser | null,
  postId: string,
  input: unknown,
) {
  const { user, post } = await requirePostEditor(actor, postId);
  const data = parseInput(postInputSchema, input);
  await validateTarget(user, data.sectionId, data.lessonId);
  if (
    post.status === "PUBLISHED" &&
    data.body.trim() === "" &&
    post.mediaStorageKey === null &&
    post.poll === null
  ) {
    throw new ValidationError({
      body: [
        "Ein veröffentlichter Beitrag braucht Text, ein Medium oder eine Frage.",
      ],
    });
  }
  await db.update(posts).set(data).where(eq(posts.id, postId));
}

/** Veröffentlichen (sofort sichtbar) oder zurück zum Entwurf. */
export async function setPostPublished(
  actor: CurrentUser | null,
  postId: string,
  published: unknown,
) {
  const { post } = await requirePostEditor(actor, postId);
  const value = parseInput(toggleSchema, published);
  if (value) {
    if (
      post.body.trim() === "" &&
      post.mediaStorageKey === null &&
      post.poll === null
    ) {
      throw new ValidationError(
        { body: ["Schreib einen Text oder lade ein Medium hoch."] },
        "Ein Beitrag braucht Text oder ein Medium.",
      );
    }
    await db
      .update(posts)
      .set({ status: "PUBLISHED", publishedAt: new Date() })
      .where(eq(posts.id, postId));
    // Follower des Lehrers benachrichtigen (nur beim ersten Veröffentlichen).
    await notifyFollowersOfNewPost(post.authorId, postId);
  } else {
    await db
      .update(posts)
      .set({ status: "DRAFT", publishedAt: null })
      .where(eq(posts.id, postId));
  }
}

/** Löscht den Beitrag UND sein Medium im Speicher. */
export async function deletePost(actor: CurrentUser | null, postId: string) {
  const { post } = await requirePostEditor(actor, postId);
  // Auch die Medien der Kommentare (Lehrer-Antworten) liegen im Speicher.
  const commentMedia = await db
    .select({ key: postComments.mediaStorageKey })
    .from(postComments)
    .where(eq(postComments.postId, postId));
  await db.delete(posts).where(eq(posts.id, postId));
  await deleteMediaObjects([
    post.mediaStorageKey,
    ...commentMedia.map((row) => row.key),
  ]);
}

const hideSchema = z.object({
  hidden: toggleSchema,
  reason: z.string().trim().max(300, "Höchstens 300 Zeichen.").default(""),
});

/** Moderation: ausblenden (mit Grund) oder wieder einblenden – nur Admin. */
export async function setPostHidden(
  actor: CurrentUser | null,
  postId: string,
  input: unknown,
) {
  const user = requireUser(actor);
  if (!canModeratePosts(user)) {
    throw new ForbiddenError();
  }
  const { hidden, reason } = parseInput(hideSchema, input);
  await loadPost(postId);
  if (hidden) {
    // Ausblenden + Begründung an den Verfasser (Benachrichtigung); offene
    // Meldungen zu diesem Beitrag gelten damit als erledigt.
    await hideContent(user, { kind: "post", id: postId }, reason);
    await db
      .update(reports)
      .set({
        status: "RESOLVED",
        resolvedById: user.id,
        resolvedAt: new Date(),
      })
      .where(and(eq(reports.postId, postId), eq(reports.status, "OPEN")));
  } else {
    await db
      .update(posts)
      .set({ hiddenAt: null, hiddenReason: null, hiddenById: null })
      .where(eq(posts.id, postId));
  }
}

// ── Frage der Woche ──────────────────────────────────────────────────────

/**
 * Setzt (oder entfernt mit `null`) die Frage der Woche eines Beitrags. Sobald
 * jemand geantwortet hat, lassen sich Antworten und Lösung nicht mehr ändern –
 * sonst stimmten die Ergebnisse nicht mehr.
 */
export async function setPostPoll(
  actor: CurrentUser | null,
  postId: string,
  input: unknown,
) {
  const { post } = await requirePostEditor(actor, postId);
  const poll: Poll | null =
    input === null
      ? null
      : parseInputWithPaths(pollSchema, input, {
          labels: {
            options: "Antwort",
            text: "Text",
            correctOptionId: "richtige Antwort",
          },
          listKeys: new Set(["options"]),
          topLevelKeys: [],
          restKey: "poll",
        });
  const [answers] = await db
    .select({ value: count() })
    .from(postPollAnswers)
    .where(eq(postPollAnswers.postId, postId));
  if (
    (answers?.value ?? 0) > 0 &&
    JSON.stringify(poll) !== JSON.stringify(post.poll)
  ) {
    throw new ConflictError(
      "Es gibt schon Antworten – die Frage lässt sich nicht mehr ändern.",
    );
  }
  if (
    poll === null &&
    post.status === "PUBLISHED" &&
    post.body.trim() === "" &&
    post.mediaStorageKey === null
  ) {
    throw new ConflictError(
      "Ein veröffentlichter Beitrag braucht Text, ein Medium oder eine Frage.",
    );
  }
  await db.update(posts).set({ poll }).where(eq(posts.id, postId));
}

// ── Medium ───────────────────────────────────────────────────────────────

const mediaRequestSchema = z.object({
  mimeType: z.string("Dateityp fehlt.").max(100),
  size: z.number("Größe fehlt."),
});

export async function requestPostMediaUpload(
  actor: CurrentUser | null,
  postId: string,
  input: unknown,
): Promise<UploadRequest> {
  const { user } = await requirePostEditor(actor, postId);
  const data = parseInput(mediaRequestSchema, input);
  const checked = checkPostMediaFile(data);
  if (!checked.ok) {
    throw new ValidationError({ file: [checked.message] }, checked.message);
  }
  const objectId = randomUUID();
  const uploadUrl = await presignUpload(
    objectKey("pending", objectId),
    { contentType: checked.mimeType, size: data.size },
    uploadUrlSeconds,
  );
  const ticket = createTicket({
    objectId,
    target: { kind: "post", postId },
    userId: user.id,
    mimeType: checked.mimeType,
    size: data.size,
    filename: "beitrag",
    expiresAt: Date.now() + ticketMilliseconds,
  });
  return { uploadUrl, ticket, contentType: checked.mimeType };
}

/** Prüft das hochgeladene Medium und hängt es an den Beitrag (ersetzt ein altes). */
export async function completePostMediaUpload(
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
  if (ticket.userId !== user.id) {
    throw new ForbiddenError();
  }
  if (ticket.target.kind !== "post") {
    throw uploadRejected("Dieser Upload gehört nicht zu einem Beitrag.");
  }
  const { post } = await requirePostEditor(user, ticket.target.postId);
  const type = materialTypeOf(ticket.mimeType) as PostMediaType;
  const { finalKey, size } = await acceptUploadedObject(
    ticket,
    "posts",
    uploadRules[type].maxBytes,
  );
  try {
    await db
      .update(posts)
      .set({
        type,
        mediaStorageKey: finalKey,
        mediaMimeType: ticket.mimeType,
        mediaSizeBytes: size,
      })
      .where(eq(posts.id, post.id));
  } catch (error) {
    if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
      // Doppelklick: dieselbe Datei ist schon gespeichert – nicht löschen.
      throw new ConflictError("Diese Datei wurde bereits gespeichert.");
    }
    await deleteObject(finalKey).catch(() => {});
    throw error;
  }
  if (post.mediaStorageKey && post.mediaStorageKey !== finalKey) {
    await deleteObject(post.mediaStorageKey).catch((error: unknown) => {
      console.error(
        `Altes Medium ${post.mediaStorageKey} nicht gelöscht`,
        error,
      );
    });
  }
}

export async function removePostMedia(
  actor: CurrentUser | null,
  postId: string,
) {
  const { post } = await requirePostEditor(actor, postId);
  if (!post.mediaStorageKey) {
    return;
  }
  if (post.status === "PUBLISHED" && post.body.trim() === "") {
    throw new ConflictError(
      "Ein veröffentlichter Beitrag braucht Text oder ein Medium – schreib erst einen Text.",
    );
  }
  await db
    .update(posts)
    .set({
      type: "TEXT",
      mediaStorageKey: null,
      mediaMimeType: null,
      mediaSizeBytes: null,
    })
    .where(eq(posts.id, postId));
  await deleteObject(post.mediaStorageKey).catch(() => {});
}

// ── Lesen (Verwaltung) ───────────────────────────────────────────────────

export type EditorPostSummary = {
  id: string;
  title: string;
  type: string;
  status: string;
  hidden: boolean;
  publishedAt: Date | null;
  updatedAt: Date;
  section: string;
  author: string;
};

/** Lehrer: eigene Beiträge. Admin: alle (für die Moderation). */
export async function listPostsForEditor(
  actor: CurrentUser | null,
): Promise<EditorPostSummary[]> {
  const user = requireUser(actor);
  if (!canWritePosts(user)) {
    throw new ForbiddenError();
  }
  const rows = await db
    .select({
      id: posts.id,
      title: posts.title,
      type: posts.type,
      status: posts.status,
      hiddenAt: posts.hiddenAt,
      publishedAt: posts.publishedAt,
      updatedAt: posts.updatedAt,
      section: sections.title,
      author: users.name,
    })
    .from(posts)
    .innerJoin(sections, eq(posts.sectionId, sections.id))
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(user.role === "ADMIN" ? undefined : eq(posts.authorId, user.id))
    .orderBy(desc(posts.updatedAt));
  return rows.map(({ hiddenAt, ...row }) => ({
    ...row,
    hidden: hiddenAt !== null,
  }));
}

export type PostTargets = {
  id: string;
  title: string;
  lessons: { id: string; title: string; course: string }[];
}[];

/** Bereiche (und deren Lektionen), in denen `actor` veröffentlichen darf. */
export async function listPostTargets(
  actor: CurrentUser | null,
): Promise<PostTargets> {
  const user = requireUser(actor);
  if (!canWritePosts(user)) {
    throw new ForbiddenError();
  }
  const allowed = await teacherSectionIds(user);
  const sectionRows = await db
    .select({ id: sections.id, title: sections.title })
    .from(sections)
    .orderBy(asc(sections.sortOrder), asc(sections.title));
  const usable = sectionRows.filter((s) =>
    canPostInSection(user, s.id, allowed),
  );
  if (usable.length === 0) {
    return [];
  }
  const assigned = await getAssignedCourseIds(user);
  const lessonRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      published: lessons.published,
      freePreview: lessons.freePreview,
      course: {
        id: courses.id,
        title: courses.title,
        published: courses.published,
        sectionId: courses.sectionId,
      },
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(
      inArray(
        courses.sectionId,
        usable.map((s) => s.id),
      ),
    )
    .orderBy(asc(courses.sortOrder), asc(lessons.sortOrder));
  return usable.map((section) => ({
    ...section,
    lessons: lessonRows
      .filter(
        (l) =>
          l.course.sectionId === section.id &&
          canViewLesson(user, l.course, l, assigned),
      )
      .map((l) => ({ id: l.id, title: l.title, course: l.course.title })),
  }));
}

export type EditorPost = {
  id: string;
  sectionId: string;
  lessonId: string | null;
  title: string;
  body: string;
  type: string;
  status: string;
  hidden: boolean;
  hiddenReason: string | null;
  media: { url: string; mimeType: string; sizeBytes: number } | null;
  poll: Poll | null;
  pollAnswerCount: number;
  isAdmin: boolean;
};

export async function getPostForEditor(
  actor: CurrentUser | null,
  postId: string,
): Promise<EditorPost> {
  const { user, post } = await requirePostEditor(actor, postId);
  const [answers] = await db
    .select({ value: count() })
    .from(postPollAnswers)
    .where(eq(postPollAnswers.postId, postId));
  return {
    id: post.id,
    sectionId: post.sectionId,
    lessonId: post.lessonId,
    title: post.title,
    body: post.body,
    type: post.type,
    status: post.status,
    hidden: post.hiddenAt !== null,
    hiddenReason: post.hiddenReason,
    media:
      post.mediaStorageKey && post.mediaMimeType
        ? {
            url: await presignDownload(post.mediaStorageKey, {
              contentType: post.mediaMimeType,
              filename: "beitrag",
              disposition: "inline",
              expiresInSeconds: downloadUrlSeconds,
            }),
            mimeType: post.mediaMimeType,
            sizeBytes: post.mediaSizeBytes ?? 0,
          }
        : null,
    poll: post.poll,
    pollAnswerCount: answers?.value ?? 0,
    isAdmin: user.role === "ADMIN",
  };
}
