import "server-only";
import { count, eq, inArray, or } from "drizzle-orm";
import { isAPIError } from "better-auth/api";
import { auth } from "@/server/auth";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { postComments, posts, users } from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  parseInput,
  ValidationError,
} from "@/server/errors";
import { deleteMediaObjects } from "@/server/services/comments";
import {
  changePasswordSchema,
  deleteAccountSchema,
} from "@/shared/schemas/auth";

// Das eigene Konto: Passwort ändern und Konto löschen (DSGVO Art. 17).
// Die `headers` braucht Better Auth, um die Sitzung zu finden – per Cookie
// (Website) oder per `Authorization: Bearer …` (spätere App).

const adminCannotDelete =
  "Admin-Konten lassen sich nicht selbst löschen. So bleibt immer jemand, der die Seite verwalten kann.";

/**
 * Neues Passwort setzen. Alle ANDEREN Sitzungen werden abgemeldet (z. B. ein
 * vergessenes Gerät); die aktuelle bekommt ein neues Token. Das Token geht an
 * API-Aufrufer zurück – die Website bekommt es als Cookie.
 */
export async function changePassword(
  actor: CurrentUser | null,
  input: unknown,
  headers: Headers,
): Promise<{ token: string | null }> {
  requireUser(actor);
  const data = parseInput(changePasswordSchema, input);
  try {
    const result = await auth.api.changePassword({
      body: {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
        revokeOtherSessions: true,
      },
      headers,
    });
    return { token: result.token };
  } catch (error) {
    throw translatePasswordError(error, "currentPassword");
  }
}

/** Was beim Löschen alles verschwindet – für die Warnung im Profil. */
export async function accountDeletionInfo(actor: CurrentUser | null) {
  const user = requireUser(actor);
  const [row] = await db
    .select({ value: count() })
    .from(posts)
    .where(eq(posts.authorId, user.id));
  return { canDelete: user.role !== "ADMIN", postCount: row?.value ?? 0 };
}

/**
 * Löscht das eigene Konto samt allem, was nur dem Nutzer gehört: Sitzungen,
 * Fortschritt, Quiz-Ergebnisse, Notizen, Kommentare, Reaktionen,
 * Benachrichtigungen (per ON DELETE CASCADE) – bei Lehrern auch die eigenen
 * Beiträge mit allen Kommentaren darunter. Lektionsdateien und Aufnahmen
 * bleiben (ohne Verfasser). Admins können sich nicht selbst löschen.
 */
export async function deleteAccount(
  actor: CurrentUser | null,
  input: unknown,
  headers: Headers,
): Promise<{ deletedPosts: number }> {
  const user = requireUser(actor);
  if (user.role === "ADMIN") {
    throw new ForbiddenError(adminCannotDelete);
  }
  const data = parseInput(deleteAccountSchema, input);
  try {
    await auth.api.verifyPassword({
      body: { password: data.password },
      headers,
    });
  } catch (error) {
    throw translatePasswordError(error, "password");
  }

  // Speicherobjekte erst NACH der Datenbank löschen: Scheitert die
  // Transaktion, zeigt nichts auf eine schon gelöschte Datei.
  const ownPosts = await db
    .select({ id: posts.id, key: posts.mediaStorageKey })
    .from(posts)
    .where(eq(posts.authorId, user.id));
  const postIds = ownPosts.map((post) => post.id);
  const commentMedia = await db
    .select({ key: postComments.mediaStorageKey })
    .from(postComments)
    .where(
      postIds.length > 0
        ? or(
            eq(postComments.authorId, user.id),
            inArray(postComments.postId, postIds),
          )
        : eq(postComments.authorId, user.id),
    );

  await db.transaction(async (tx) => {
    // Beiträge zuerst – sie blockieren das Löschen des Kontos (RESTRICT).
    await tx.delete(posts).where(eq(posts.authorId, user.id));
    await tx.delete(users).where(eq(users.id, user.id));
  });

  await deleteMediaObjects([
    ...ownPosts.map((post) => post.key),
    ...commentMedia.map((row) => row.key),
  ]);
  return { deletedPosts: ownPosts.length };
}

function translatePasswordError(error: unknown, field: string): unknown {
  if (!isAPIError(error)) return error;
  switch (error.body?.code) {
    case "INVALID_PASSWORD":
      return new ValidationError({ [field]: ["Das Passwort stimmt nicht."] });
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
      return new ValidationError({
        newPassword: ["Das Passwort hat eine ungültige Länge."],
      });
    case "CREDENTIAL_ACCOUNT_NOT_FOUND":
      return new ConflictError(
        "Für dieses Konto ist kein Passwort hinterlegt.",
      );
    default:
      return error;
  }
}
