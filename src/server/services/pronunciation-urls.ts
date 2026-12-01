import "server-only";
import { inArray } from "drizzle-orm";
import { db } from "@/server/db";
import { pronunciations } from "@/server/db/schema";
import { downloadUrlSeconds } from "@/server/services/material-urls";
import { presignDownload } from "@/server/storage";
import { pronunciationKey } from "@/shared/harakat";
import type { AudioMap } from "@/shared/schemas/pronunciations";

// Signierte Abruf-URLs für Aussprache-Aufnahmen. Eigene Datei ohne Rechteprüfung
// (wie material-urls.ts): Wer sie aufruft, muss vorher geprüft haben, dass der
// Nutzer die Inhalte sehen darf, zu denen die Texte gehören.

/** Normalisierter Text → signierte URL, nur für Texte mit Aufnahme. */
export async function signedPronunciationUrls(
  texts: Iterable<string>,
): Promise<AudioMap> {
  const keys = [...new Set([...texts].map(pronunciationKey))].filter(Boolean);
  if (keys.length === 0) {
    return {};
  }
  const rows = await db
    .select({
      text: pronunciations.text,
      storageKey: pronunciations.storageKey,
      mimeType: pronunciations.mimeType,
    })
    .from(pronunciations)
    .where(inArray(pronunciations.text, keys));

  const entries = await Promise.all(
    rows.map(
      async (row) =>
        [
          row.text,
          await presignDownload(row.storageKey, {
            contentType: row.mimeType,
            filename: "aussprache",
            disposition: "inline",
            expiresInSeconds: downloadUrlSeconds,
          }),
        ] as const,
    ),
  );
  return Object.fromEntries(entries);
}
