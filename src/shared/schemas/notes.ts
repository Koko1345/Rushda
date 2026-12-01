import { z } from "zod";

// Persönliche Notizen zu Lektionen – für Website und (spätere) App.

export const noteMaxLength = 10_000;

/** Speichern: leerer Text = Notiz löschen. */
export const noteInputSchema = z.object({
  body: z
    .string("Bitte gib einen Text ein.")
    .max(noteMaxLength, `Höchstens ${noteMaxLength} Zeichen.`),
});

/** GET/PUT /api/v1/lessons/:id/note – `null`, wenn es (noch) keine gibt. */
export const lessonNoteSchema = z
  .object({ body: z.string(), updatedAt: z.iso.datetime() })
  .nullable();
export type LessonNote = z.infer<typeof lessonNoteSchema>;

/** Eine Notiz in "Meine Notizen" – mit Weg zur Lektion. */
export const myNoteSchema = z.object({
  body: z.string(),
  updatedAt: z.iso.datetime(),
  lesson: z.object({ id: z.uuid(), slug: z.string(), title: z.string() }),
  course: z.object({ slug: z.string(), title: z.string() }),
  section: z.object({ slug: z.string() }),
});
export type MyNote = z.infer<typeof myNoteSchema>;

export const myNotesSchema = z.object({ notes: z.array(myNoteSchema) });
