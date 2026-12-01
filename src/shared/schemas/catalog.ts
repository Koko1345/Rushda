import { z } from "zod";
import { viewerExerciseSchema } from "@/shared/schemas/exercises";
import { courseProgressSchema } from "@/shared/schemas/progress";
import { audioMapSchema } from "@/shared/schemas/pronunciations";
import { viewerQuizSchema } from "@/shared/schemas/quizzes";
import { materialTypes } from "@/shared/upload-config";

// Was Website und (spätere) App über Bereiche, Kurse und Lektionen zu sehen
// bekommen – bereits nach Sichtbarkeit gefiltert.

const sectionRefSchema = z.object({
  slug: z.string(),
  title: z.string(),
  titleAr: z.string().nullable(),
  // Übergeordneter Bereich (z. B. Arabisch über Lesen) – für die Pfad-Navigation.
  parent: z.object({ slug: z.string(), title: z.string() }).nullable(),
});

export const sectionSummarySchema = sectionRefSchema.extend({
  id: z.uuid(),
  description: z.string(),
  courseCount: z.number().int(),
  // Titel der Unterbereiche (nur eine Ebene; leer = keine).
  subsectionTitles: z.array(z.string()),
});

export const courseSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  published: z.boolean(),
  lessonCount: z.number().int(),
});

export const sectionDetailSchema = sectionSummarySchema
  .omit({ courseCount: true, subsectionTitles: true })
  .extend({
    // Unterbereiche – auch die ohne sichtbaren Kurs (`courseCount: 0` =
    // „Bald verfügbar“).
    subsections: z.array(sectionSummarySchema),
    courses: z.array(courseSummarySchema),
  });

export const lessonSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  published: z.boolean(),
  freePreview: z.boolean(),
});

export const courseDetailSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  published: z.boolean(),
  section: sectionRefSchema,
  // `completed`: vom angemeldeten Nutzer abgeschlossen (Besucher: immer false).
  // `summary`: Kurzbeschreibung für die Lektionskarte (leer = keine) – wie der
  // Titel auch für Besucher sichtbar.
  lessons: z.array(
    lessonSummarySchema.extend({ summary: z.string(), completed: z.boolean() }),
  ),
  // Fortschritt im Kurs – `null` für Besucher.
  progress: courseProgressSchema.nullable(),
  // Darf der Nutzer die Lektionen dieses Kurses bearbeiten? (für "Bearbeiten"-Links)
  canEdit: z.boolean(),
});

const lessonLinkSchema = z.object({ slug: z.string(), title: z.string() });

// Inhaltsbaum eines Bereichs (Seitenleiste auf Kurs- und Lektionsseiten):
// alle sichtbaren Kurse mit ihren sichtbaren Lektionen, ohne Inhalt.
export const sectionTreeSchema = sectionRefSchema.extend({
  courses: z.array(
    z.object({
      id: z.uuid(),
      slug: z.string(),
      title: z.string(),
      published: z.boolean(),
      lessons: z.array(lessonSummarySchema.extend({ completed: z.boolean() })),
      // Abgeschlossen/gesamt – `null` für Besucher.
      progress: z
        .object({ completed: z.number().int(), total: z.number().int() })
        .nullable(),
    }),
  ),
});

// Eine Datei der Lektion mit kurzlebigen, signierten URLs (noch mindestens 1 Stunde gültig).
export const viewerMaterialSchema = z.object({
  id: z.uuid(),
  type: z.enum(materialTypes),
  title: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int(),
  /** Zum Anzeigen (inline). */
  url: z.url(),
  /** Zum Herunterladen (mit Originalnamen). */
  downloadUrl: z.url(),
});

export const lessonDetailSchema = lessonSummarySchema.extend({
  // Abgeschlossen? `null` für Besucher (ohne Konto kein Fortschritt).
  completed: z.boolean().nullable(),
  // Dateien – nur, wenn die Lektion vollständig gelesen werden darf.
  materials: z.array(viewerMaterialSchema),
  // Bei Anrissen: wie viele Dateien es nach der Anmeldung gäbe.
  hiddenMaterialCount: z.number().int(),
  // Übungen ("Arabisch lesen") – wie Dateien nur bei vollem Zugriff.
  exercises: z.array(viewerExerciseSchema),
  hiddenExerciseCount: z.number().int(),
  // Aufnahmen für alle arabischen Texte in den Übungen (Text → signierte URL).
  audio: audioMapSchema,
  // Quiz (ohne Lösungen) – wie Dateien nur bei vollem Zugriff.
  quiz: viewerQuizSchema.nullable(),
  // Bei Anrissen: Gäbe es nach der Anmeldung ein Quiz?
  hasHiddenQuiz: z.boolean(),
  // Vollständiger Markdown-Inhalt – oder nur der Anfang, wenn `isTeaser`.
  content: z.string(),
  isTeaser: z.boolean(),
  // Lernziel über „Lektion abgeschlossen“ – leer bei Anrissen und wenn keins gesetzt ist.
  goal: z.string(),
  course: z.object({
    slug: z.string(),
    title: z.string(),
    published: z.boolean(),
  }),
  section: sectionRefSchema,
  previous: lessonLinkSchema.nullable(),
  next: lessonLinkSchema.nullable(),
  canEdit: z.boolean(),
});

export type SectionSummary = z.infer<typeof sectionSummarySchema>;
export type SectionDetail = z.infer<typeof sectionDetailSchema>;
export type CourseSummary = z.infer<typeof courseSummarySchema>;
export type CourseDetail = z.infer<typeof courseDetailSchema>;
export type LessonSummary = z.infer<typeof lessonSummarySchema>;
export type LessonDetail = z.infer<typeof lessonDetailSchema>;
export type SectionTree = z.infer<typeof sectionTreeSchema>;
export type ViewerMaterial = z.infer<typeof viewerMaterialSchema>;
