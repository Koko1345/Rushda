import { z } from "zod";
import { containsArabic } from "@/shared/arabic";
import { pronunciationKey } from "@/shared/harakat";

// Aussprache-Bibliothek: Eingaben (Verwaltung) und Ausgaben (Website, App).

// Der arabische Text, zu dem eine Aufnahme gehört – wird normalisiert, damit
// „بَّ“ immer gleich gespeichert wird, egal in welcher Reihenfolge getippt.
export const pronunciationTextSchema = z
  .string("Bitte gib den arabischen Text ein.")
  .transform(pronunciationKey)
  .pipe(
    z
      .string()
      .min(1, "Bitte gib den arabischen Text ein.")
      // Eine Aufnahme gehört zu einem Wort, einem Satz oder einem ganzen Vers.
      .max(600, "Höchstens 600 Zeichen – längere Verse bitte teilen.")
      .refine(containsArabic, "Der Text muss arabische Schrift enthalten."),
  );

export const requestPronunciationUploadSchema = z.object({
  text: pronunciationTextSchema,
  mimeType: z.string("Dateityp fehlt.").max(100),
  size: z.number("Größe fehlt."),
});

/**
 * Aufnahmen zu Texten: normalisierter Text → kurzlebige, signierte Audio-URL.
 * Fehlt ein Text, gibt es (noch) keine Aufnahme dafür.
 */
export const audioMapSchema = z.record(z.string(), z.url());
export type AudioMap = z.infer<typeof audioMapSchema>;

/**
 * Platzhalter-Töne (`pnpm dev:audio`, nur Entwicklung) liegen im Speicher unter
 * einem Schlüssel mit diesem Anfang – so erkennt die Verwaltung sie als „kein
 * echter Ton“.
 */
export const placeholderMarker = "platzhalter-";
