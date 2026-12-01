import "server-only";
import { auth } from "@/server/auth";
import { ForbiddenError, UnauthenticatedError } from "@/server/errors";
import { type UserRole, userRoleSchema } from "@/shared/schemas/user";

// Der angemeldete Nutzer, so wie Services ihn sehen ("actor" = wer handelt).
export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

/**
 * Liest den angemeldeten Nutzer aus den HTTP-Headern – egal ob Cookie (Website)
 * oder `Authorization: Bearer …` (App). Gibt `null` zurück, wenn niemand angemeldet ist.
 */
export async function getCurrentUser(
  headers: Headers,
): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers });
  if (!session) {
    return null;
  }
  const { id, name, email, role } = session.user;
  return { id, name, email, role: userRoleSchema.parse(role) };
}

export function hasRole(
  user: CurrentUser | null,
  roles: readonly UserRole[],
): boolean {
  return user !== null && roles.includes(user.role);
}

/** Wirft `UnauthenticatedError`, wenn niemand angemeldet ist. */
export function requireUser(user: CurrentUser | null): CurrentUser {
  if (!user) {
    throw new UnauthenticatedError();
  }
  return user;
}

/**
 * Wirft `UnauthenticatedError` (nicht angemeldet) oder `ForbiddenError`
 * (angemeldet, aber falsche Rolle). Gibt sonst den Nutzer zurück.
 */
export function requireRole(
  user: CurrentUser | null,
  roles: readonly UserRole[],
): CurrentUser {
  const current = requireUser(user);
  if (!roles.includes(current.role)) {
    throw new ForbiddenError();
  }
  return current;
}
