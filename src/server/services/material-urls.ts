import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/server/db";
import { materials } from "@/server/db/schema";
import { presignDownload } from "@/server/storage";
import type { ViewerMaterial } from "@/shared/schemas/catalog";

// Dateien einer Lektion mit kurzlebigen, signierten Abruf-URLs.
// Eigene Datei (statt materials.ts), damit catalog.ts sie ohne Ringimport nutzen
// kann. WICHTIG: Nur aufrufen, NACHDEM geprüft ist, dass der Nutzer die Lektion
// vollständig lesen darf (siehe getLesson in catalog.ts).

/**
 * Gültigkeit der Abruf-URLs: 2 Stunden. Sie werden zwischengespeichert und nach
 * spätestens 1 Stunde neu signiert – jede ausgegebene URL gilt also noch
 * mindestens 1 Stunde (so freigegeben – Videos sollen nicht abbrechen).
 */
export const downloadUrlSeconds = 2 * 60 * 60;

export async function signedMaterialsForLesson(
  lessonId: string,
): Promise<ViewerMaterial[]> {
  const rows = await db
    .select({
      id: materials.id,
      type: materials.type,
      title: materials.title,
      mimeType: materials.mimeType,
      sizeBytes: materials.sizeBytes,
      storageKey: materials.storageKey,
      originalFilename: materials.originalFilename,
    })
    .from(materials)
    .where(eq(materials.lessonId, lessonId))
    .orderBy(asc(materials.sortOrder), asc(materials.createdAt));

  return Promise.all(
    rows.map(async ({ storageKey, originalFilename, ...material }) => {
      const options = {
        // Typ aus der Datenbank (per Magic Bytes bestätigt) – nicht aus dem Speicher.
        contentType: material.mimeType,
        filename: originalFilename,
        expiresInSeconds: downloadUrlSeconds,
      };
      return {
        ...material,
        url: await presignDownload(storageKey, {
          ...options,
          disposition: "inline",
        }),
        downloadUrl: await presignDownload(storageKey, {
          ...options,
          disposition: "attachment",
        }),
      };
    }),
  );
}

/** Anzahl der Dateien (für den Hinweis bei gesperrten Lektionen). */
export async function countMaterials(lessonId: string): Promise<number> {
  const rows = await db
    .select({ id: materials.id })
    .from(materials)
    .where(eq(materials.lessonId, lessonId));
  return rows.length;
}
