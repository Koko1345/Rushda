import "server-only";
import { asc, eq, max } from "drizzle-orm";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { flashcards } from "@/server/db/schema";
import { NotFoundError, parseInput, requireId } from "@/server/errors";
import { requireLessonEditor } from "@/server/services/lessons";
import {
  type EditorFlashcard,
  flashcardInputSchema,
} from "@/shared/schemas/flashcards";

// Eigene Karteikarten von Lehrern zu einer Lektion (Vokabeln, Fachbegriffe …).
// Anlegen, ändern, löschen: wie Übungen – ADMIN und die dem Kurs zugewiesenen
// Lehrer (requireLessonEditor). Studenten bekommen die Karten in ihre
// Wiederholung, sobald sie die Lektion abgeschlossen haben (review.ts).

const cardNotFound = "Diese Karte gibt es nicht.";

export async function listFlashcardsForEditor(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<EditorFlashcard[]> {
  await requireLessonEditor(actor, lessonId);
  return db
    .select({
      id: flashcards.id,
      front: flashcards.front,
      back: flashcards.back,
      audioText: flashcards.audioText,
    })
    .from(flashcards)
    .where(eq(flashcards.lessonId, lessonId))
    .orderBy(asc(flashcards.sortOrder), asc(flashcards.createdAt));
}

export async function createFlashcard(
  actor: CurrentUser | null,
  lessonId: string,
  input: unknown,
) {
  const user = requireUser(actor);
  await requireLessonEditor(user, lessonId);
  const data = parseInput(flashcardInputSchema, input);
  const [last] = await db
    .select({ value: max(flashcards.sortOrder) })
    .from(flashcards)
    .where(eq(flashcards.lessonId, lessonId));
  const [card] = await db
    .insert(flashcards)
    .values({
      lessonId,
      ...data,
      sortOrder: (last?.value ?? -1) + 1,
      createdById: user.id,
    })
    .returning({ id: flashcards.id });
  return { id: card!.id };
}

/** Lädt die Karte und prüft, ob der Nutzer ihre Lektion bearbeiten darf. */
async function requireCardEditor(actor: CurrentUser | null, cardId: string) {
  requireUser(actor);
  requireId(cardId, cardNotFound);
  const [card] = await db
    .select({ lessonId: flashcards.lessonId })
    .from(flashcards)
    .where(eq(flashcards.id, cardId));
  if (!card) throw new NotFoundError(cardNotFound);
  try {
    await requireLessonEditor(actor, card.lessonId);
  } catch (error) {
    throw error instanceof NotFoundError
      ? new NotFoundError(cardNotFound)
      : error;
  }
  return card;
}

export async function updateFlashcard(
  actor: CurrentUser | null,
  cardId: string,
  input: unknown,
) {
  const card = await requireCardEditor(actor, cardId);
  const data = parseInput(flashcardInputSchema, input);
  await db.update(flashcards).set(data).where(eq(flashcards.id, cardId));
  return card;
}

/**
 * Löschen (auch Lehrer – wie Übungen). Der Lernstand der Studenten zu dieser
 * Karte bleibt als verwaister Schlüssel liegen und wird einfach übergangen.
 */
export async function deleteFlashcard(
  actor: CurrentUser | null,
  cardId: string,
) {
  const card = await requireCardEditor(actor, cardId);
  await db.delete(flashcards).where(eq(flashcards.id, cardId));
  return card;
}
