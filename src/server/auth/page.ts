import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getCurrentUser, hasRole } from "@/server/auth/permissions";
import type { UserRole } from "@/shared/schemas/user";

// Hilfen für Seiten (Server Components). `cache` sorgt dafür, dass die Session
// pro Seitenaufruf nur einmal geladen wird, auch wenn Kopfzeile und Seite fragen.
//
// Den Cookie-Header aus `cookies()` neu zusammensetzen: Setzt eine Server
// Action ein neues Sitzungs-Cookie (z. B. "Passwort ändern" – alle alten
// Sitzungen sind dann gelöscht), baut Next.js die Seite im selben Request neu
// auf. `cookies()` kennt dann schon das neue Cookie, `headers()` noch das alte.
// Doku: node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cookies.md
export const getPageUser = cache(async () => {
  const requestHeaders = new Headers(await headers());
  const jar = (await cookies()).toString();
  if (jar) requestHeaders.set("cookie", jar);
  else requestHeaders.delete("cookie");
  return getCurrentUser(requestHeaders);
});

/** Leitet zur Anmeldung weiter, wenn niemand angemeldet ist. */
export async function requirePageUser() {
  const user = await getPageUser();
  if (!user) {
    redirect("/anmelden");
  }
  return user;
}

/**
 * Wie `requirePageUser`, zeigt bei falscher Rolle aber eine 404-Seite – so verrät
 * die Seite nicht einmal, dass es diesen Bereich gibt. (`forbidden()` für eine
 * echte 403-Seite ist in Next.js 16 noch experimentell.)
 * Die Services prüfen die Rolle trotzdem selbst noch einmal.
 */
export async function requirePageRole(roles: readonly UserRole[]) {
  const user = await requirePageUser();
  if (!hasRole(user, roles)) {
    notFound();
  }
  return user;
}
