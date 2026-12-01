import "server-only";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/server/db";
import { exercises } from "@/server/db/schema";
import { signedPronunciationUrls } from "@/server/services/pronunciation-urls";
import { exerciseAudioTexts } from "@/shared/exercise-logic";
import {
  exerciseContentSchema,
  type ViewerExercise,
} from "@/shared/schemas/exercises";
import type { AudioMap } from "@/shared/schemas/pronunciations";

// Übungen einer Lektion für die Anzeige – samt Aufnahmen. Ohne Rechteprüfung
// (wie material-urls.ts): NUR aufrufen, nachdem geprüft ist, dass der Nutzer
// die Lektion vollständig sehen darf (siehe getLesson in catalog.ts).

type ExerciseRow = {
  id: string;
  title: string;
  type: string;
  data: unknown;
};

/**
 * Prüft die gespeicherten Daten noch einmal mit zod. Kaputte Einträge (z. B.
 * nach einer Schema-Änderung) werden übersprungen und protokolliert, statt die
 * ganze Lektion abstürzen zu lassen.
 */
export function toViewerExercises(rows: ExerciseRow[]): ViewerExercise[] {
  return rows.flatMap((row) => {
    const parsed = exerciseContentSchema.safeParse({
      type: row.type,
      data: row.data,
    });
    if (!parsed.success) {
      console.error(`Übung ${row.id} hat ungültige Daten`, parsed.error);
      return [];
    }
    return [{ id: row.id, title: row.title, ...parsed.data }];
  });
}

export async function exercisesForLesson(
  lessonId: string,
): Promise<{ exercises: ViewerExercise[]; audio: AudioMap }> {
  const rows = await db
    .select({
      id: exercises.id,
      title: exercises.title,
      type: exercises.type,
      data: exercises.data,
    })
    .from(exercises)
    .where(eq(exercises.lessonId, lessonId))
    .orderBy(asc(exercises.sortOrder), asc(exercises.createdAt));
  const viewerExercises = toViewerExercises(rows);
  const audio = await signedPronunciationUrls(
    viewerExercises.flatMap(exerciseAudioTexts),
  );
  return { exercises: viewerExercises, audio };
}

/** Anzahl der Übungen (für den Hinweis bei gesperrten Lektionen). */
export async function countExercises(lessonId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(exercises)
    .where(eq(exercises.lessonId, lessonId));
  return row?.value ?? 0;
}
