import { z } from "zod";
import { slugMaxLength, slugPattern } from "@/shared/slug";

// Eingaben für Bereiche, Kurse und Lektionen (Verwaltung).
// Leerer Slug = "aus dem Titel erzeugen" (macht der Service).

const titleSchema = z
  .string("Bitte gib einen Titel ein.")
  .trim()
  .min(1, "Bitte gib einen Titel ein.")
  .max(120, "Der Titel darf höchstens 120 Zeichen lang sein.");

const optionalSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(slugMaxLength, `Höchstens ${slugMaxLength} Zeichen.`)
  .refine((slug) => slug === "" || slugPattern.test(slug), {
    message:
      "Nur Kleinbuchstaben a–z, Ziffern und einzelne Bindestriche (z. B. „fiqh-grundlagen“).",
  })
  .default("");

const descriptionSchema = z
  .string()
  .trim()
  .max(2000, "Die Beschreibung darf höchstens 2000 Zeichen lang sein.")
  .default("");

// Formularfelder kommen als Text; leere Eingabe → null.
const optionalArabicTitleSchema = z
  .string()
  .trim()
  .max(120, "Der arabische Titel darf höchstens 120 Zeichen lang sein.")
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .default(null);

export const sectionInputSchema = z.object({
  title: titleSchema,
  titleAr: optionalArabicTitleSchema,
  slug: optionalSlugSchema,
  description: descriptionSchema,
  // Unterbereich von … (leer = oberster Bereich). Die Regeln (nur eine Ebene)
  // prüft der Service.
  parentId: z
    .union([z.literal(""), z.uuid("Bitte wähle einen Bereich.")])
    .default("")
    .transform((value) => value || null),
});

export const courseInputSchema = z.object({
  sectionId: z.uuid("Bitte wähle einen Bereich."),
  title: titleSchema,
  slug: optionalSlugSchema,
  description: descriptionSchema,
});

export const lessonInputSchema = z.object({
  courseId: z.uuid("Kurs fehlt."),
  title: titleSchema,
  slug: optionalSlugSchema,
  // Kurzbeschreibung für die Lektionskarte auf der Level-Seite.
  summary: z
    .string()
    .trim()
    .max(200, "Die Kurzbeschreibung ist zu lang (höchstens 200 Zeichen).")
    .default(""),
  // Lernziel: steht über „Lektion abgeschlossen“ (z. B. „Ich kann …“).
  goal: z
    .string()
    .trim()
    .max(200, "Das Lernziel ist zu lang (höchstens 200 Zeichen).")
    .default(""),
  content: z
    .string()
    .max(100_000, "Der Inhalt ist zu lang (höchstens 100.000 Zeichen).")
    .default(""),
});

// Beim Bearbeiten bleibt die Lektion in ihrem Kurs – Verschieben ist ein
// eigener Schritt (`lessonMoveSchema`, Service `moveLesson`).
export const lessonUpdateSchema = lessonInputSchema.omit({ courseId: true });

// Lektion in ein anderes Level (= Kurs) desselben Bereichs verschieben.
export const lessonMoveSchema = z.object({
  courseId: z.uuid("Bitte wähle ein Level."),
});

// Neue Reihenfolge nach Drag-and-Drop: alle IDs der Liste in der neuen Reihenfolge.
export const reorderSchema = z
  .array(z.uuid())
  .min(1)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length, "Doppelte Einträge.");

export const publishSchema = z.boolean();

// Dateiname aus dem Browser: nur der Name (ohne Pfad), ohne Steuerzeichen.
const filenameSchema = z
  .string("Dateiname fehlt.")
  .transform((name) =>
    (name.split(/[\\/]/).pop() ?? "")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim(),
  )
  .pipe(
    z
      .string()
      .min(1, "Dateiname fehlt.")
      .max(200, "Der Dateiname ist zu lang (höchstens 200 Zeichen)."),
  );

// Angaben, bevor eine Datei hochgeladen wird (Schritt 1 des Upload-Ablaufs).
export const requestUploadSchema = z.object({
  lessonId: z.uuid("Lektion fehlt."),
  filename: filenameSchema,
  mimeType: z.string("Dateityp fehlt.").max(100),
  size: z.number("Größe fehlt."),
});

export const materialTitleSchema = z
  .string("Bitte gib einen Namen ein.")
  .trim()
  .min(1, "Bitte gib einen Namen ein.")
  .max(200, "Der Name darf höchstens 200 Zeichen lang sein.");

// Lehrer einem Kurs zuweisen (Nutzer-IDs von Better Auth sind Text, keine UUIDs).
export const teacherAssignmentSchema = z.object({
  userId: z
    .string("Bitte wähle einen Lehrer.")
    .trim()
    .min(1, "Bitte wähle einen Lehrer.")
    .max(128),
});

export type SectionInput = z.input<typeof sectionInputSchema>;
export type CourseInput = z.input<typeof courseInputSchema>;
export type LessonInput = z.input<typeof lessonInputSchema>;
export type LessonMoveInput = z.input<typeof lessonMoveSchema>;
