// Legt Platzhalter-Töne in der Aussprache-Bibliothek an – für alle Texte, die
// noch keine Aufnahme haben. Nur für Entwicklung und Tests (siehe
// scripts/dev-audio.ts und scripts/e2e-setup.ts).
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { exercises, pronunciations } from "@/server/db/schema";
import { toViewerExercises } from "@/server/services/exercise-content";
import { objectKey, putObject } from "@/server/storage";
import { exerciseAudioTexts } from "@/shared/exercise-logic";
import { alphabetPronunciationTexts, pronunciationKey } from "@/shared/harakat";
import { placeholderMarker } from "@/shared/schemas/pronunciations";
import { sineWav } from "./wav";

/** Alle Texte aus Buchstaben-Übersicht und Übungen, normalisiert. */
export async function allPronunciationTexts(): Promise<string[]> {
  const rows = await db
    .select({
      id: exercises.id,
      title: exercises.title,
      type: exercises.type,
      data: exercises.data,
    })
    .from(exercises);
  const texts = [
    ...alphabetPronunciationTexts(),
    ...toViewerExercises(rows).flatMap(exerciseAudioTexts),
  ].map(pronunciationKey);
  return [...new Set(texts)];
}

/** Legt für jeden Text ohne Aufnahme einen Ton an. Gibt die Anzahl zurück. */
export async function addPlaceholderPronunciations(
  texts: string[],
): Promise<number> {
  const existing = await db
    .select({ text: pronunciations.text })
    .from(pronunciations);
  const recorded = new Set(existing.map((row) => row.text));
  let added = 0;
  for (const [index, text] of texts.entries()) {
    if (recorded.has(text)) {
      continue;
    }
    // Jeder Text bekommt eine etwas andere Tonhöhe – so hört man den Wechsel.
    const wav = sineWav(330 + (index % 24) * 20);
    const key = objectKey(
      "pronunciations",
      `${placeholderMarker}${randomUUID()}`,
    );
    await putObject(key, wav, "audio/wav");
    await db.insert(pronunciations).values({
      text,
      storageKey: key,
      mimeType: "audio/wav",
      sizeBytes: wav.byteLength,
    });
    added++;
  }
  return added;
}
