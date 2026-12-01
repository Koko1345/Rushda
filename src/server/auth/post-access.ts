import "server-only";
import type { CurrentUser } from "@/server/auth/permissions";
import type { PostStatus } from "@/shared/schemas/posts";

// Alle Regeln für Beiträge im Lern-Feed – an genau einer Stelle (siehe
// CLAUDE.md, "Lern-Feed"). Reine Funktionen ohne Datenbank.

export type PostRef = {
  authorId: string;
  status: PostStatus;
  hiddenAt: Date | null;
};

/** Veröffentlicht und nicht von der Moderation ausgeblendet. */
export function isPublicPost(post: PostRef): boolean {
  return post.status === "PUBLISHED" && post.hiddenAt === null;
}

const isAdmin = (actor: CurrentUser | null) => actor?.role === "ADMIN";
const isAuthor = (actor: CurrentUser | null, post: PostRef) =>
  actor !== null && actor.id === post.authorId;

/**
 * Taucht der Beitrag für den Nutzer auf (mindestens als Vorschau)?
 * Öffentliche für alle; Entwürfe und Ausgeblendetes nur für Verfasser und Admin.
 */
export function canSeePost(actor: CurrentUser | null, post: PostRef): boolean {
  return isPublicPost(post) || isAuthor(actor, post) || isAdmin(actor);
}

/**
 * Darf der Nutzer Text und Medium sehen? Besucher ohne Konto bekommen nur die
 * Vorschau (Titel, Lehrer, Bereich) – so freigegeben.
 */
export function canReadPostFull(
  actor: CurrentUser | null,
  post: PostRef,
): boolean {
  return actor !== null && canSeePost(actor, post);
}

/** "Hilfreich" und "Merken": angemeldet und der Beitrag ist öffentlich. */
export function canInteractWithPost(
  actor: CurrentUser | null,
  post: PostRef,
): boolean {
  return actor !== null && isPublicPost(post);
}

/**
 * Bearbeiten und Löschen: der Verfasser (solange er Lehrer oder Admin ist)
 * und jeder Admin.
 */
export function canEditPost(actor: CurrentUser | null, post: PostRef): boolean {
  if (isAdmin(actor)) return true;
  return actor?.role === "TEACHER" && isAuthor(actor, post);
}

/** Ausblenden / wieder einblenden – nur der Admin (Moderation). */
export function canModeratePosts(actor: CurrentUser | null): boolean {
  return isAdmin(actor);
}

/**
 * In welchem Bereich darf jemand veröffentlichen? Admin überall, Lehrer nur in
 * Bereichen, in denen er einen Kurs hat (so freigegeben – Fachlichkeit).
 */
export function canPostInSection(
  actor: CurrentUser | null,
  sectionId: string,
  teacherSectionIds: ReadonlySet<string>,
): boolean {
  if (isAdmin(actor)) return true;
  return actor?.role === "TEACHER" && teacherSectionIds.has(sectionId);
}

/** Darf jemand überhaupt Beiträge schreiben? */
export function canWritePosts(actor: CurrentUser | null): boolean {
  return actor?.role === "ADMIN" || actor?.role === "TEACHER";
}

// ── Kommentare (Paket 2) ─────────────────────────────────────────────────

export type CommentRef = {
  authorId: string;
  createdAt: Date;
  hiddenAt: Date | null;
};

/** Kommentieren: angemeldet und der Beitrag ist öffentlich. */
export function canComment(actor: CurrentUser | null, post: PostRef): boolean {
  return actor !== null && isPublicPost(post);
}

/** Kommentare lesen: wer den Beitrag vollständig lesen darf (nicht Besucher). */
export function canReadComments(
  actor: CurrentUser | null,
  post: PostRef,
): boolean {
  return canReadPostFull(actor, post);
}

/** Ausgeblendete Kommentare sehen nur ihr Verfasser und der Admin. */
export function canSeeComment(
  actor: CurrentUser | null,
  comment: CommentRef,
): boolean {
  return (
    comment.hiddenAt === null ||
    actor?.id === comment.authorId ||
    actor?.role === "ADMIN"
  );
}

/** Bearbeiten: nur der Verfasser, nur innerhalb des Zeitfensters (5 Minuten). */
export function canEditComment(
  actor: CurrentUser | null,
  comment: CommentRef,
  editWindowMs: number,
  now: number = Date.now(),
): boolean {
  return (
    actor !== null &&
    actor.id === comment.authorId &&
    comment.hiddenAt === null &&
    now - comment.createdAt.getTime() <= editWindowMs
  );
}

/**
 * Löschen: der Verfasser des Kommentars, der Lehrer des Beitrags (unter seinen
 * Beiträgen) und der Admin.
 */
export function canDeleteComment(
  actor: CurrentUser | null,
  comment: CommentRef,
  post: PostRef,
): boolean {
  if (actor === null) return false;
  return (
    actor.id === comment.authorId || canEditPost(actor, post) // Verfasser des Beitrags (als Lehrer) oder Admin
  );
}

/**
 * "Antwort des Lehrers" markieren und Medien (z. B. Erklärvideo) an eigene
 * Antworten hängen: der Lehrer des Beitrags und der Admin. Studenten laden
 * nie hoch (CLAUDE.md).
 */
export function canModerateThread(
  actor: CurrentUser | null,
  post: PostRef,
): boolean {
  return canEditPost(actor, post);
}

/** Melden: angemeldet, nicht der eigene Inhalt. */
export function canReport(
  actor: CurrentUser | null,
  authorId: string,
): boolean {
  return actor !== null && actor.id !== authorId;
}
