import "server-only";
import { and, asc, eq, ne } from "drizzle-orm";
import {
  type CurrentUser,
  requireRole,
  requireUser,
} from "@/server/auth/permissions";
import { db } from "@/server/db";
import { courseTeachers, users } from "@/server/db/schema";
import { ForbiddenError, NotFoundError, parseInput } from "@/server/errors";
import type { MeResponse } from "@/shared/schemas/me";
import { setUserRoleSchema, type UserListItem } from "@/shared/schemas/user";

// Services bekommen den Nutzer ("actor") übergeben, statt ihn selbst aus Cookies
// zu lesen. So funktionieren sie gleich für Website, API und Tests.

export async function getProfile(
  actor: CurrentUser | null,
): Promise<MeResponse> {
  const user = requireUser(actor);
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/** Alle Nutzer, älteste zuerst. Nur für ADMIN. */
export async function listUsers(
  actor: CurrentUser | null,
): Promise<UserListItem[]> {
  requireRole(actor, ["ADMIN"]);
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.createdAt));
}

/**
 * Setzt die Rolle eines Nutzers auf STUDENT oder TEACHER. Nur für ADMIN.
 * Regeln: keine Änderung der eigenen Rolle, Admins können nicht herabgestuft
 * werden, ADMIN kann nicht vergeben werden (siehe `assignableRoles`).
 */
export async function setUserRole(actor: CurrentUser | null, input: unknown) {
  const admin = requireRole(actor, ["ADMIN"]);
  const { userId, role } = parseInput(setUserRoleSchema, input);

  if (userId === admin.id) {
    throw new ForbiddenError("Du kannst deine eigene Rolle nicht ändern.");
  }

  const updated = await db.transaction(async (tx) => {
    // Die Bedingung "role != ADMIN" steht direkt im UPDATE. So kann ein Admin auch
    // dann nicht herabgestuft werden, wenn er zwischen Prüfen und Ändern Admin wurde.
    const [row] = await tx
      .update(users)
      .set({ role })
      .where(and(eq(users.id, userId), ne(users.role, "ADMIN")))
      .returning({ id: users.id, role: users.role });
    // CLAUDE.md: Wer kein Lehrer mehr ist, verliert seine Kurszuweisungen –
    // im selben Schritt, damit es nie einen halben Zustand gibt.
    if (row && row.role !== "TEACHER") {
      await tx.delete(courseTeachers).where(eq(courseTeachers.userId, userId));
    }
    return row;
  });

  if (updated) {
    return updated;
  }

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId));
  if (!existing) {
    throw new NotFoundError("Diesen Nutzer gibt es nicht.");
  }
  throw new ForbiddenError(
    "Die Rolle eines Administrators kann hier nicht geändert werden.",
  );
}
