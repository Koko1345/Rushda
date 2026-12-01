import "server-only";
import { and, asc, count, eq, gt, inArray } from "drizzle-orm";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import {
  canModeratePosts,
  canReport,
  canSeeComment,
  canSeePost,
  isPublicPost,
} from "@/server/auth/post-access";
import { db } from "@/server/db";
import { postComments, posts, reports, users } from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  parseInput,
  requireId,
  ValidationError,
} from "@/server/errors";
import { notify } from "@/server/services/notifications";
import {
  moderationDecisionSchema,
  type ReportReason,
  reportInputSchema,
} from "@/shared/schemas/community";

// Melden und Moderieren (Paket 2). Jeder Angemeldete kann fremde Beiträge und
// Kommentare melden; der ADMIN entscheidet: ausblenden (mit Begründung, die der
// Verfasser per Benachrichtigung bekommt – Digital Services Act) oder abweisen.

const notFound = "Diesen Inhalt gibt es nicht.";

type Target = { kind: "post" | "comment"; id: string };

/** Lädt das Ziel und prüft, ob es gemeldet werden kann. */
async function loadTarget(actor: CurrentUser, target: Target) {
  requireId(target.id, notFound);
  if (target.kind === "post") {
    const [post] = await db
      .select({
        id: posts.id,
        authorId: posts.authorId,
        status: posts.status,
        hiddenAt: posts.hiddenAt,
      })
      .from(posts)
      .where(eq(posts.id, target.id));
    if (!post || !canSeePost(actor, post)) throw new NotFoundError(notFound);
    return {
      postId: post.id,
      commentId: null,
      authorId: post.authorId,
      hiddenAt: post.hiddenAt,
      publicPost: isPublicPost(post),
    };
  }
  const [comment] = await db
    .select({
      id: postComments.id,
      postId: postComments.postId,
      authorId: postComments.authorId,
      createdAt: postComments.createdAt,
      hiddenAt: postComments.hiddenAt,
      post: {
        authorId: posts.authorId,
        status: posts.status,
        hiddenAt: posts.hiddenAt,
      },
    })
    .from(postComments)
    .innerJoin(posts, eq(postComments.postId, posts.id))
    .where(eq(postComments.id, target.id));
  if (
    !comment ||
    !canSeePost(actor, comment.post) ||
    !canSeeComment(actor, comment)
  ) {
    throw new NotFoundError(notFound);
  }
  return {
    postId: comment.postId,
    commentId: comment.id,
    authorId: comment.authorId,
    hiddenAt: comment.hiddenAt,
    publicPost: isPublicPost(comment.post),
  };
}

/** Einen Beitrag oder Kommentar melden (einmal je Nutzer und Inhalt). */
/** Spam-Schutz: höchstens so viele Meldungen je Nutzer und Stunde. */
export const reportRateLimit = { max: 10, windowMs: 60 * 60_000 };

export async function reportContent(
  actor: CurrentUser | null,
  target: Target,
  input: unknown,
) {
  const user = requireUser(actor);
  const data = parseInput(reportInputSchema, input);
  const loaded = await loadTarget(user, target);
  if (!canReport(user, loaded.authorId)) {
    throw new ConflictError("Eigene Inhalte kannst du nicht melden.");
  }
  if (loaded.hiddenAt !== null || !loaded.publicPost) {
    throw new ConflictError("Dieser Inhalt ist bereits nicht mehr sichtbar.");
  }
  const existing = await db
    .select({ id: reports.id })
    .from(reports)
    .where(
      and(
        eq(reports.reporterId, user.id),
        eq(reports.status, "OPEN"),
        loaded.commentId
          ? eq(reports.commentId, loaded.commentId)
          : and(eq(reports.postId, loaded.postId)),
      ),
    );
  if (existing.length > 0) {
    // Schon gemeldet – kein Fehler, nichts doppelt.
    return;
  }
  const [recent] = await db
    .select({ value: count() })
    .from(reports)
    .where(
      and(
        eq(reports.reporterId, user.id),
        gt(reports.createdAt, new Date(Date.now() - reportRateLimit.windowMs)),
      ),
    );
  if ((recent?.value ?? 0) >= reportRateLimit.max) {
    throw new ConflictError(
      "Du hast in der letzten Stunde schon sehr viel gemeldet. Bitte versuche es später noch einmal.",
    );
  }
  await db.insert(reports).values({
    postId: loaded.commentId ? null : loaded.postId,
    commentId: loaded.commentId,
    reporterId: user.id,
    reason: data.reason,
    details: data.details,
  });
}

// ── Moderation (nur Admin) ───────────────────────────────────────────────

export type ModerationItem = {
  kind: "post" | "comment";
  id: string;
  postId: string;
  title: string;
  excerpt: string;
  author: string;
  reports: { reason: ReportReason; details: string; createdAt: Date }[];
};

/** Offene Meldungen, zusammengefasst je Inhalt – älteste zuerst. */
export async function listOpenReports(
  actor: CurrentUser | null,
): Promise<ModerationItem[]> {
  const user = requireUser(actor);
  if (!canModeratePosts(user)) throw new ForbiddenError();
  const rows = await db
    .select({
      postId: reports.postId,
      commentId: reports.commentId,
      reason: reports.reason,
      details: reports.details,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .where(eq(reports.status, "OPEN"))
    .orderBy(asc(reports.createdAt));

  const postIds = [
    ...new Set(rows.flatMap((r) => (r.postId ? [r.postId] : []))),
  ];
  const commentIds = [
    ...new Set(rows.flatMap((r) => (r.commentId ? [r.commentId] : []))),
  ];
  const [postRows, commentRows] = await Promise.all([
    postIds.length
      ? db
          .select({
            id: posts.id,
            title: posts.title,
            body: posts.body,
            author: users.name,
          })
          .from(posts)
          .innerJoin(users, eq(posts.authorId, users.id))
          .where(inArray(posts.id, postIds))
      : [],
    commentIds.length
      ? db
          .select({
            id: postComments.id,
            postId: postComments.postId,
            body: postComments.body,
            author: users.name,
            title: posts.title,
          })
          .from(postComments)
          .innerJoin(users, eq(postComments.authorId, users.id))
          .innerJoin(posts, eq(postComments.postId, posts.id))
          .where(inArray(postComments.id, commentIds))
      : [],
  ]);

  const items = new Map<string, ModerationItem>();
  for (const row of rows) {
    const key = row.commentId ? `c:${row.commentId}` : `p:${row.postId}`;
    let item = items.get(key);
    if (!item) {
      if (row.commentId) {
        const c = commentRows.find((x) => x.id === row.commentId);
        if (!c) continue;
        item = {
          kind: "comment",
          id: c.id,
          postId: c.postId,
          title: c.title,
          excerpt: c.body.slice(0, 300),
          author: c.author,
          reports: [],
        };
      } else {
        const p = postRows.find((x) => x.id === row.postId);
        if (!p) continue;
        item = {
          kind: "post",
          id: p.id,
          postId: p.id,
          title: p.title,
          excerpt: p.body.slice(0, 300),
          author: p.author,
          reports: [],
        };
      }
      items.set(key, item);
    }
    item.reports.push({
      reason: row.reason,
      details: row.details,
      createdAt: row.createdAt,
    });
  }
  return [...items.values()];
}

/**
 * Entscheidung zu einem gemeldeten Inhalt: ausblenden (Begründung Pflicht,
 * Verfasser wird benachrichtigt) oder Meldungen abweisen.
 */
export async function decideReport(
  actor: CurrentUser | null,
  target: Target,
  input: unknown,
) {
  const user = requireUser(actor);
  if (!canModeratePosts(user)) throw new ForbiddenError();
  const decision = parseInput(moderationDecisionSchema, input);
  const loaded = await loadTarget(user, target);
  if (decision.action === "hide") {
    if (decision.reason === "") {
      throw new ValidationError({
        reason: [
          "Bitte nenne einen Grund – der Verfasser bekommt ihn mitgeteilt.",
        ],
      });
    }
    await hideContent(user, target, decision.reason);
  }
  const forTarget = loaded.commentId
    ? eq(reports.commentId, loaded.commentId)
    : eq(reports.postId, loaded.postId);
  await db
    .update(reports)
    .set({
      status: decision.action === "hide" ? "RESOLVED" : "DISMISSED",
      resolvedById: user.id,
      resolvedAt: new Date(),
    })
    .where(and(forTarget, eq(reports.status, "OPEN")));
}

/**
 * Blendet einen Beitrag oder Kommentar aus und benachrichtigt den Verfasser
 * mit der Begründung. (Auch von setPostHidden benutzt.)
 */
export async function hideContent(
  moderator: CurrentUser,
  target: Target,
  reason: string,
) {
  const values = {
    hiddenAt: new Date(),
    hiddenReason: reason || null,
    hiddenById: moderator.id,
  };
  if (target.kind === "post") {
    const [post] = await db
      .update(posts)
      .set(values)
      .where(eq(posts.id, target.id))
      .returning({ authorId: posts.authorId });
    if (!post) throw new NotFoundError(notFound);
    await notify([
      {
        userId: post.authorId,
        type: "CONTENT_HIDDEN",
        actorId: moderator.id,
        postId: target.id,
        detail: reason || null,
      },
    ]);
  } else {
    const [comment] = await db
      .update(postComments)
      .set(values)
      .where(eq(postComments.id, target.id))
      .returning({
        authorId: postComments.authorId,
        postId: postComments.postId,
      });
    if (!comment) throw new NotFoundError(notFound);
    await notify([
      {
        userId: comment.authorId,
        type: "CONTENT_HIDDEN",
        actorId: moderator.id,
        postId: comment.postId,
        commentId: target.id,
        detail: reason || null,
      },
    ]);
  }
}
