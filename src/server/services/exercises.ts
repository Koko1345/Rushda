import "server-only";
import { and, asc, eq, max } from "drizzle-orm";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { exercises } from "@/server/db/schema";
import {
  ConflictError,
  describePath,
  NotFoundError,
  parseInput,
  parseInputWithPaths,
  requireId,
  ValidationError,
} from "@/server/errors";
import { toViewerExercises } from "@/server/services/exercise-content";
import { requireLessonEditor } from "@/server/services/lessons";
import { reorderSchema } from "@/shared/schemas/content";
import {
  exerciseInputSchema,
  type ViewerExercise,
} from "@/shared/schemas/exercises";

// Übungen anlegen, bearbeiten, sortieren, löschen. Es gelten die Rechte der
// Lektion: ADMIN überall, TEACHER in seinen Kursen – auch löschen (so freigegeben,
// wie bei Dateien).

const exerciseNotFound = "Diese Übung gibt es nicht.";

// ── Eingaben prüfen ──────────────────────────────────────────────────────

const pathLabels: Record<string, string> = {
  items: "Silbe",
  words: "Wort",
  syllables: "Silbe",
  letters: "Buchstaben",
  text: "Arabisch",
  transliteration: "Umschrift",
  meaning: "Bedeutung",
  questionCount: "Anzahl der Fragen",
  mode: "Art der Frage",
  lines: "Zeile",
  translation: "Übersetzung",
  verse: "Versnummer",
  reference: "Quelle",
  cards: "Karte",
  parts: "Teil",
  marks: "Markierung",
};

const listKeys = new Set([
  "items",
  "words",
  "syllables",
  "letters",
  "lines",
  "cards",
  "parts",
]);

/**
 * Macht aus dem Pfad eines zod-Fehlers eine lesbare Stelle:
 * ["words", 1, "syllables", 0] → „Wort 2, Silbe 1“.
 */
export function describeIssuePath(path: readonly PropertyKey[]): string {
  return describePath(path, pathLabels, listKeys);
}

/**
 * Wie `parseInput`, aber mit genauen Fehlerstellen – bei Listen mit vielen
 * Zeilen hilft „Bitte überprüfe deine Eingaben“ allein nicht weiter.
 */
function parseExerciseInput(input: unknown) {
  return parseInputWithPaths(exerciseInputSchema, input, {
    labels: pathLabels,
    listKeys,
    topLevelKeys: ["title", "type"],
    restKey: "data",
    stripRestKey: true,
  });
}

// ── Lesen ────────────────────────────────────────────────────────────────

const columns = {
  id: exercises.id,
  title: exercises.title,
  type: exercises.type,
  data: exercises.data,
};

export async function listExercisesForEditor(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<ViewerExercise[]> {
  await requireLessonEditor(actor, lessonId);
  const rows = await db
    .select(columns)
    .from(exercises)
    .where(eq(exercises.lessonId, lessonId))
    .orderBy(asc(exercises.sortOrder), asc(exercises.createdAt));
  return toViewerExercises(rows);
}

/** Lädt eine Übung und prüft, ob `actor` ihre Lektion bearbeiten darf. */
async function requireExerciseEditor(
  actor: CurrentUser | null,
  exerciseId: string,
) {
  requireUser(actor);
  requireId(exerciseId, exerciseNotFound);
  const [row] = await db
    .select({ ...columns, lessonId: exercises.lessonId })
    .from(exercises)
    .where(eq(exercises.id, exerciseId));
  if (!row) {
    throw new NotFoundError(exerciseNotFound);
  }
  try {
    await requireLessonEditor(actor, row.lessonId);
  } catch (error) {
    // Nicht verraten, dass es die Übung gibt.
    throw error instanceof NotFoundError
      ? new NotFoundError(exerciseNotFound)
      : error;
  }
  return row;
}

export type EditorExercise = ViewerExercise & { lessonId: string };

export async function getExerciseForEditor(
  actor: CurrentUser | null,
  exerciseId: string,
): Promise<EditorExercise> {
  const row = await requireExerciseEditor(actor, exerciseId);
  const [exercise] = toViewerExercises([row]);
  if (!exercise) {
    throw new NotFoundError(exerciseNotFound);
  }
  return { ...exercise, lessonId: row.lessonId };
}

// ── Schreiben ────────────────────────────────────────────────────────────

/** Legt eine Übung am Ende der Lektion an. */
export async function createExercise(
  actor: CurrentUser | null,
  lessonId: string,
  input: unknown,
): Promise<{ id: string }> {
  requireUser(actor);
  await requireLessonEditor(actor, lessonId);
  const data = parseExerciseInput(input);
  const [last] = await db
    .select({ value: max(exercises.sortOrder) })
    .from(exercises)
    .where(eq(exercises.lessonId, lessonId));
  const [created] = await db
    .insert(exercises)
    .values({
      lessonId,
      title: data.title,
      type: data.type,
      data: data.data,
      sortOrder: (last?.value ?? -1) + 1,
    })
    .returning({ id: exercises.id });
  return created!;
}

/** Ändert Titel und Inhalte. Der Typ bleibt (eine neue Übung anlegen, um ihn zu wechseln). */
export async function updateExercise(
  actor: CurrentUser | null,
  exerciseId: string,
  input: unknown,
): Promise<{ lessonId: string }> {
  const existing = await requireExerciseEditor(actor, exerciseId);
  const data = parseExerciseInput(input);
  if (data.type !== existing.type) {
    throw new ValidationError({
      type: ["Der Typ einer Übung lässt sich nicht ändern."],
    });
  }
  await db
    .update(exercises)
    .set({ title: data.title, data: data.data })
    .where(eq(exercises.id, exerciseId));
  return { lessonId: existing.lessonId };
}

export async function reorderExercises(
  actor: CurrentUser | null,
  lessonId: string,
  orderedIds: unknown,
) {
  await requireLessonEditor(actor, lessonId);
  const ids = parseInput(reorderSchema, orderedIds);
  const existing = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(eq(exercises.lessonId, lessonId));
  const known = new Set(existing.map((row) => row.id));
  if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
    throw new ConflictError(
      "Die Liste hat sich inzwischen geändert. Bitte lade die Seite neu.",
    );
  }
  await db.transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx
        .update(exercises)
        .set({ sortOrder: index })
        .where(and(eq(exercises.id, id), eq(exercises.lessonId, lessonId)));
    }
  });
}

export async function deleteExercise(
  actor: CurrentUser | null,
  exerciseId: string,
): Promise<{ lessonId: string }> {
  const existing = await requireExerciseEditor(actor, exerciseId);
  await db.delete(exercises).where(eq(exercises.id, exerciseId));
  return { lessonId: existing.lessonId };
}
