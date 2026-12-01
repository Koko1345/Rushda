import { z } from "zod";

// Lernfortschritt für Website und (spätere) App.

const lessonLinkSchema = z.object({ slug: z.string(), title: z.string() });

/** Zusammenfassung für einen Kurs (nur sichtbare Lektionen zählen). */
export const courseProgressSchema = z.object({
  completed: z.number().int(),
  total: z.number().int(),
  percent: z.number().int().min(0).max(100),
  nextLesson: lessonLinkSchema.nullable(),
});
export type CourseProgress = z.infer<typeof courseProgressSchema>;

/** Ein Kurs, in dem der Nutzer schon etwas abgeschlossen hat. */
export const myCourseProgressSchema = courseProgressSchema.extend({
  course: z.object({ id: z.uuid(), slug: z.string(), title: z.string() }),
  section: z.object({ slug: z.string(), title: z.string() }),
  lastActivityAt: z.iso.datetime(),
});
export type MyCourseProgress = z.infer<typeof myCourseProgressSchema>;

/** Alle Kurse mit Fortschritt – zuletzt genutzte zuerst. */
export const myProgressSchema = z.object({
  courses: z.array(myCourseProgressSchema),
});
export type MyProgress = z.infer<typeof myProgressSchema>;

export const setCompletedSchema = z.boolean("Bitte true oder false angeben.");
