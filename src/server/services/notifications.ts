import "server-only";
import { and, count, desc, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { follows, notifications, posts, users } from "@/server/db/schema";
import type {
  NotificationType,
  ViewerNotification,
} from "@/shared/schemas/community";

// Benachrichtigungen in der Seite (Glocke in der Kopfzeile). Werden von den
// Services ausgelöst – nie an sich selbst.

type NewNotification = {
  userId: string;
  type: NotificationType;
  actorId: string | null;
  postId?: string | null;
  commentId?: string | null;
  detail?: string | null;
};

/** Legt Benachrichtigungen an – ohne die an den Auslöser selbst, ohne Doppelte. */
export async function notify(items: NewNotification[]) {
  const seen = new Set<string>();
  const values = items.filter((item) => {
    const key = `${item.userId}|${item.type}|${item.postId}|${item.commentId}`;
    if (item.userId === item.actorId || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (values.length > 0) {
    await db.insert(notifications).values(values);
  }
}

/**
 * Neuer Beitrag eines Lehrers → alle Follower. Nur beim ersten
 * Veröffentlichen (nicht erneut nach "zurück zum Entwurf").
 */
export async function notifyFollowersOfNewPost(
  authorId: string,
  postId: string,
) {
  const [already] = await db
    .select({ value: count() })
    .from(notifications)
    .where(
      and(
        eq(notifications.postId, postId),
        eq(notifications.type, "NEW_POST_FROM_FOLLOWED"),
      ),
    );
  if ((already?.value ?? 0) > 0) return;
  const followers = await db
    .select({ userId: follows.followerId })
    .from(follows)
    .where(eq(follows.teacherId, authorId));
  await notify(
    followers.map(({ userId }) => ({
      userId,
      type: "NEW_POST_FROM_FOLLOWED" as const,
      actorId: authorId,
      postId,
    })),
  );
}

const pageSize = 30;

/** Die neuesten Benachrichtigungen mit Text und Ziel-Link. */
export async function listNotifications(
  actor: CurrentUser | null,
): Promise<ViewerNotification[]> {
  const user = requireUser(actor);
  const rows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      postId: notifications.postId,
      commentId: notifications.commentId,
      detail: notifications.detail,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
      actorName: users.name,
      postTitle: posts.title,
    })
    .from(notifications)
    .leftJoin(users, eq(notifications.actorId, users.id))
    .leftJoin(posts, eq(notifications.postId, posts.id))
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(pageSize);

  return rows.map((row) => {
    const who = row.actorName ?? "Jemand";
    const title = row.postTitle ? `„${row.postTitle}“` : "einem Beitrag";
    const href = row.postId
      ? `/beitraege/${row.postId}${row.commentId ? `#kommentar-${row.commentId}` : ""}`
      : "/entdecken";
    const text = {
      COMMENT_ON_MY_POST: `${who} hat unter ${title} geschrieben.`,
      REPLY_TO_MY_COMMENT: `${who} hat dir unter ${title} geantwortet.`,
      NEW_POST_FROM_FOLLOWED: `${who} hat ${title} veröffentlicht.`,
      CONTENT_HIDDEN: `Dein Inhalt bei ${title} wurde von der Moderation ausgeblendet${row.detail ? `: ${row.detail}` : "."}`,
    }[row.type];
    return {
      id: row.id,
      type: row.type,
      text,
      href,
      createdAt: row.createdAt.toISOString(),
      read: row.readAt !== null,
    };
  });
}

/** Für die Glocke: Anzahl ungelesener (Besucher: 0). */
export async function unreadNotificationCount(
  actor: CurrentUser | null,
): Promise<number> {
  if (!actor) return 0;
  const [row] = await db
    .select({ value: count() })
    .from(notifications)
    .where(
      and(eq(notifications.userId, actor.id), isNull(notifications.readAt)),
    );
  return row?.value ?? 0;
}

/** Gelesene Benachrichtigungen werden nach so vielen Tagen gelöscht. */
export const notificationRetentionDays = 90;

/**
 * Alles als gelesen markieren – und dabei die eigenen, längst gelesenen
 * Benachrichtigungen aufräumen (sonst wüchse die Tabelle endlos). Ungelesene
 * bleiben immer, egal wie alt.
 */
export async function markAllNotificationsRead(
  actor: CurrentUser | null,
  now = new Date(),
) {
  const user = requireUser(actor);
  await db
    .update(notifications)
    .set({ readAt: now })
    .where(
      and(eq(notifications.userId, user.id), isNull(notifications.readAt)),
    );
  const cutoff = new Date(
    now.getTime() - notificationRetentionDays * 24 * 60 * 60_000,
  );
  await db
    .delete(notifications)
    .where(
      and(
        eq(notifications.userId, user.id),
        isNotNull(notifications.readAt),
        lt(notifications.readAt, cutoff),
      ),
    );
}
