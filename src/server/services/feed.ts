import "server-only";
import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  or,
  type SQL,
} from "drizzle-orm";
import { canViewLesson } from "@/server/auth/content-access";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import {
  canEditPost,
  canInteractWithPost,
  canReadPostFull,
  canSeePost,
} from "@/server/auth/post-access";
import { db } from "@/server/db";
import {
  courses,
  follows,
  postPollAnswers,
  lessons,
  postBookmarks,
  postReactions,
  posts,
  sections,
  teacherProfiles,
  users,
} from "@/server/db/schema";
import {
  NotFoundError,
  parseInput,
  requireId,
  ValidationError,
} from "@/server/errors";
import { getAssignedCourseIds } from "@/server/services/catalog";
import { commentCounts } from "@/server/services/comments";
import { downloadUrlSeconds } from "@/server/services/material-urls";
import { presignDownload } from "@/server/storage";
import type { Poll, ViewerPoll } from "@/shared/schemas/community";
import {
  type FeedFilter,
  type FeedPage,
  type FeedPost,
  toggleSchema,
} from "@/shared/schemas/posts";

// Lern-Feed lesen: Beiträge (neueste zuerst), "Mehr laden", "Hilfreich",
// "Merken". Besucher bekommen nur eine kurze Vorschau (Titel, Lehrer, Bereich).

const pageSize = 10;
const teaserSize = 6;
const postNotFound = "Diesen Beitrag gibt es nicht.";

// ── Cursor ───────────────────────────────────────────────────────────────
// "Mehr laden" merkt sich den LETZTEN gezeigten Beitrag (Zeit + ID) statt
// einer Seitenzahl. Erscheinen inzwischen neue Beiträge, rutscht dadurch
// nichts doppelt oder gar nicht durch ("Cursor-Paginierung").

export function encodeCursor(publishedAt: Date, id: string): string {
  return Buffer.from(`${publishedAt.toISOString()}|${id}`).toString(
    "base64url",
  );
}

export function decodeCursor(
  cursor: string | null | undefined,
): { publishedAt: Date; id: string } | null {
  if (!cursor) return null;
  const [iso, id, ...rest] = Buffer.from(cursor, "base64url")
    .toString("utf8")
    .split("|");
  const publishedAt = new Date(iso ?? "");
  if (
    rest.length > 0 ||
    !id ||
    !/^[0-9a-f-]{36}$/.test(id) ||
    Number.isNaN(publishedAt.getTime())
  ) {
    return null;
  }
  return { publishedAt, id };
}

// ── Zeilen → Beiträge ────────────────────────────────────────────────────

const feedColumns = {
  id: posts.id,
  authorId: posts.authorId,
  type: posts.type,
  title: posts.title,
  body: posts.body,
  status: posts.status,
  publishedAt: posts.publishedAt,
  createdAt: posts.createdAt,
  hiddenAt: posts.hiddenAt,
  lessonId: posts.lessonId,
  mediaStorageKey: posts.mediaStorageKey,
  mediaMimeType: posts.mediaMimeType,
  mediaSizeBytes: posts.mediaSizeBytes,
  poll: posts.poll,
  author: { name: users.name, slug: teacherProfiles.slug },
  section: { slug: sections.slug, title: sections.title },
};

type FeedRow = {
  id: string;
  authorId: string;
  type: FeedPost["type"];
  title: string;
  body: string;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: Date | null;
  createdAt: Date;
  hiddenAt: Date | null;
  lessonId: string | null;
  mediaStorageKey: string | null;
  mediaMimeType: string | null;
  mediaSizeBytes: number | null;
  poll: Poll | null;
  author: { name: string; slug: string };
  section: { slug: string; title: string };
};

function baseQuery() {
  return db
    .select(feedColumns)
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .innerJoin(teacherProfiles, eq(teacherProfiles.userId, posts.authorId))
    .innerJoin(sections, eq(posts.sectionId, sections.id));
}

/** Ergänzt Medien-URLs, Lektionslinks und Reaktionen – je nach Rechten. */
async function toFeedPosts(
  actor: CurrentUser | null,
  rows: FeedRow[],
): Promise<FeedPost[]> {
  const ids = rows.map((row) => row.id);
  const lessonIds = [
    ...new Set(rows.flatMap((row) => (row.lessonId ? [row.lessonId] : []))),
  ];

  const pollIds = rows.filter((row) => row.poll).map((row) => row.id);
  const [
    helpfulCounts,
    mine,
    bookmarks,
    lessonRows,
    assigned,
    comments,
    pollCounts,
    myPollAnswers,
  ] = await Promise.all([
    ids.length > 0 && actor
      ? db
          .select({ postId: postReactions.postId, value: count() })
          .from(postReactions)
          .where(inArray(postReactions.postId, ids))
          .groupBy(postReactions.postId)
      : [],
    ids.length > 0 && actor
      ? db
          .select({ postId: postReactions.postId })
          .from(postReactions)
          .where(
            and(
              inArray(postReactions.postId, ids),
              eq(postReactions.userId, actor.id),
            ),
          )
      : [],
    ids.length > 0 && actor
      ? db
          .select({ postId: postBookmarks.postId })
          .from(postBookmarks)
          .where(
            and(
              inArray(postBookmarks.postId, ids),
              eq(postBookmarks.userId, actor.id),
            ),
          )
      : [],
    lessonIds.length > 0 && actor
      ? db
          .select({
            id: lessons.id,
            title: lessons.title,
            slug: lessons.slug,
            published: lessons.published,
            freePreview: lessons.freePreview,
            course: {
              id: courses.id,
              slug: courses.slug,
              published: courses.published,
            },
            sectionSlug: sections.slug,
          })
          .from(lessons)
          .innerJoin(courses, eq(lessons.courseId, courses.id))
          .innerJoin(sections, eq(courses.sectionId, sections.id))
          .where(inArray(lessons.id, lessonIds))
      : [],
    getAssignedCourseIds(actor),
    actor ? commentCounts(ids) : new Map<string, number>(),
    pollIds.length > 0 && actor
      ? db
          .select({
            postId: postPollAnswers.postId,
            optionId: postPollAnswers.optionId,
            value: count(),
          })
          .from(postPollAnswers)
          .where(inArray(postPollAnswers.postId, pollIds))
          .groupBy(postPollAnswers.postId, postPollAnswers.optionId)
      : [],
    pollIds.length > 0 && actor
      ? db
          .select({
            postId: postPollAnswers.postId,
            optionId: postPollAnswers.optionId,
          })
          .from(postPollAnswers)
          .where(
            and(
              inArray(postPollAnswers.postId, pollIds),
              eq(postPollAnswers.userId, actor.id),
            ),
          )
      : [],
  ]);
  const myAnswer = new Map(myPollAnswers.map((r) => [r.postId, r.optionId]));

  const helpful = new Map(helpfulCounts.map((r) => [r.postId, r.value]));
  const helpfulByMe = new Set(mine.map((r) => r.postId));
  const bookmarked = new Set(bookmarks.map((r) => r.postId));
  const lessonById = new Map(lessonRows.map((l) => [l.id, l]));

  return Promise.all(
    rows.map(async (row): Promise<FeedPost> => {
      const full = canReadPostFull(actor, row);
      const lesson = row.lessonId ? lessonById.get(row.lessonId) : undefined;
      return {
        id: row.id,
        type: row.type,
        title: row.title,
        author: row.author,
        section: row.section,
        publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
        full,
        body: full ? row.body : null,
        media:
          full && row.mediaStorageKey && row.mediaMimeType
            ? {
                url: await presignDownload(row.mediaStorageKey, {
                  contentType: row.mediaMimeType,
                  filename: "beitrag",
                  disposition: "inline",
                  expiresInSeconds: downloadUrlSeconds,
                }),
                mimeType: row.mediaMimeType,
                sizeBytes: row.mediaSizeBytes ?? 0,
              }
            : null,
        // Den Lektionslink nur zeigen, wenn der Leser die Lektion sehen darf.
        lesson:
          full &&
          lesson &&
          canViewLesson(actor, lesson.course, lesson, assigned)
            ? {
                title: lesson.title,
                href: `/bereiche/${lesson.sectionSlug}/${lesson.course.slug}/${lesson.slug}`,
              }
            : null,
        helpfulCount: full ? (helpful.get(row.id) ?? 0) : 0,
        commentCount: full ? (comments.get(row.id) ?? 0) : 0,
        poll:
          full && row.poll
            ? viewerPoll(
                row.poll,
                pollCounts.filter((c) => c.postId === row.id),
                myAnswer.get(row.id) ?? null,
                canEditPost(actor, row),
                canInteractWithPost(actor, row),
              )
            : null,
        helpfulByMe: helpfulByMe.has(row.id),
        bookmarkedByMe: bookmarked.has(row.id),
        hidden: row.hiddenAt !== null,
        canEdit: canEditPost(actor, row),
      };
    }),
  );
}

/**
 * Die Frage der Woche für den Leser. Lösung, Erklärung und Verteilung erst
 * nach der eigenen Antwort – Verfasser/Admin sehen sie immer.
 */
export function viewerPoll(
  poll: Poll,
  counts: { optionId: string; value: number }[],
  myAnswer: string | null,
  isEditor: boolean,
  canAnswer: boolean,
): ViewerPoll {
  const total = counts.reduce((sum, c) => sum + c.value, 0);
  const resultsVisible = myAnswer !== null || isEditor;
  return {
    options: poll.options.map((option) => {
      const n = counts.find((c) => c.optionId === option.id)?.value ?? 0;
      return {
        id: option.id,
        text: option.text,
        percent: resultsVisible
          ? total === 0
            ? 0
            : Math.round((n / total) * 100)
          : null,
      };
    }),
    myAnswer,
    correctOptionId: resultsVisible ? poll.correctOptionId : null,
    explanation: resultsVisible ? poll.explanation : null,
    total,
    resultsVisible,
    canAnswer: canAnswer && myAnswer === null,
  };
}

/** Antwort auf die Frage der Woche – einmal je Nutzer, danach fest. */
export async function answerPoll(
  actor: CurrentUser | null,
  postId: string,
  optionId: unknown,
) {
  const user = await requireInteractablePost(actor, postId);
  const [post] = await db
    .select({ poll: posts.poll })
    .from(posts)
    .where(eq(posts.id, postId));
  const option = typeof optionId === "string" ? optionId : "";
  if (!post?.poll || !post.poll.options.some((o) => o.id === option)) {
    throw new ValidationError({ optionId: ["Diese Antwort gibt es nicht."] });
  }
  await db
    .insert(postPollAnswers)
    .values({ postId, userId: user.id, optionId: option })
    .onConflictDoNothing();
}

// ── Feed ─────────────────────────────────────────────────────────────────

/**
 * Veröffentlichte, nicht ausgeblendete Beiträge, neueste zuerst. Besucher
 * bekommen nur eine kurze Vorschau ohne "Mehr laden".
 */
export async function getFeed(
  actor: CurrentUser | null,
  filter: FeedFilter,
  cursor?: string | null,
): Promise<FeedPage> {
  const conditions: (SQL | undefined)[] = [
    eq(posts.status, "PUBLISHED"),
    isNull(posts.hiddenAt),
  ];
  if (filter.kind === "following") {
    if (!actor) {
      return { posts: [], nextCursor: null, teaser: true };
    }
    const followed = db
      .select({ id: follows.teacherId })
      .from(follows)
      .where(eq(follows.followerId, actor.id));
    conditions.push(inArray(posts.authorId, followed));
  } else if (filter.kind === "section") {
    conditions.push(eq(sections.slug, filter.slug));
  } else if (filter.kind === "author") {
    conditions.push(eq(teacherProfiles.slug, filter.slug));
  }

  const teaser = actor === null;
  const after = teaser ? null : decodeCursor(cursor);
  if (after) {
    conditions.push(
      or(
        lt(posts.publishedAt, after.publishedAt),
        and(eq(posts.publishedAt, after.publishedAt), lt(posts.id, after.id)),
      ),
    );
  }

  const limit = teaser ? teaserSize : pageSize;
  // Einen mehr laden als gezeigt: So wissen wir, ob es weitergeht.
  const rows = (await baseQuery()
    .where(and(...conditions))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(limit + 1)) as FeedRow[];
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    posts: await toFeedPosts(actor, page),
    nextCursor:
      !teaser && rows.length > limit && last?.publishedAt
        ? encodeCursor(last.publishedAt, last.id)
        : null,
    teaser,
  };
}

/** Ein Beitrag – für Verfasser/Admin auch als Entwurf oder ausgeblendet. */
export async function getPost(
  actor: CurrentUser | null,
  postId: string,
): Promise<FeedPost> {
  requireId(postId, postNotFound);
  const [row] = (await baseQuery().where(eq(posts.id, postId))) as FeedRow[];
  if (!row || !canSeePost(actor, row)) {
    throw new NotFoundError(postNotFound);
  }
  const [post] = await toFeedPosts(actor, [row]);
  return post!;
}

// ── Hilfreich / Merken ───────────────────────────────────────────────────

async function requireInteractablePost(
  actor: CurrentUser | null,
  postId: string,
) {
  const user = requireUser(actor);
  requireId(postId, postNotFound);
  const [post] = await db
    .select({
      authorId: posts.authorId,
      status: posts.status,
      hiddenAt: posts.hiddenAt,
    })
    .from(posts)
    .where(eq(posts.id, postId));
  if (!post || !canInteractWithPost(user, post)) {
    throw new NotFoundError(postNotFound);
  }
  return user;
}

export async function setHelpful(
  actor: CurrentUser | null,
  postId: string,
  helpful: unknown,
) {
  const user = await requireInteractablePost(actor, postId);
  const value = parseInput(toggleSchema, helpful);
  if (value) {
    await db
      .insert(postReactions)
      .values({ postId, userId: user.id })
      .onConflictDoNothing();
  } else {
    await db
      .delete(postReactions)
      .where(
        and(
          eq(postReactions.postId, postId),
          eq(postReactions.userId, user.id),
        ),
      );
  }
}

export async function setBookmark(
  actor: CurrentUser | null,
  postId: string,
  bookmarked: unknown,
) {
  const user = await requireInteractablePost(actor, postId);
  const value = parseInput(toggleSchema, bookmarked);
  if (value) {
    await db
      .insert(postBookmarks)
      .values({ postId, userId: user.id })
      .onConflictDoNothing();
  } else {
    await db
      .delete(postBookmarks)
      .where(
        and(
          eq(postBookmarks.postId, postId),
          eq(postBookmarks.userId, user.id),
        ),
      );
  }
}

/** Gemerkte Beiträge (nur noch öffentliche), zuletzt gemerkte zuerst. */
export async function listBookmarks(
  actor: CurrentUser | null,
): Promise<FeedPost[]> {
  const user = requireUser(actor);
  const rows = (await db
    .select(feedColumns)
    .from(postBookmarks)
    .innerJoin(posts, eq(postBookmarks.postId, posts.id))
    .innerJoin(users, eq(posts.authorId, users.id))
    .innerJoin(teacherProfiles, eq(teacherProfiles.userId, posts.authorId))
    .innerJoin(sections, eq(posts.sectionId, sections.id))
    .where(
      and(
        eq(postBookmarks.userId, user.id),
        eq(posts.status, "PUBLISHED"),
        isNull(posts.hiddenAt),
      ),
    )
    .orderBy(desc(postBookmarks.createdAt))) as FeedRow[];
  return toFeedPosts(user, rows);
}
