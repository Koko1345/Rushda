import { z } from "zod";

// Lehrer-Dashboard: Auswertung eines Kurses – für Website und (spätere) App.
// Lehrer sehen nur ihre zugewiesenen Kurse (Admin alle). Namen erscheinen nur
// in der Studentenliste (Fortschritt, Quiz-Durchschnitt) – bei einzelnen
// Quizfragen gibt es nur Zahlen.

export const studentStatsSchema = z.object({
  id: z.string(),
  name: z.string(),
  completed: z.number().int(),
  total: z.number().int(),
  percent: z.number().int().min(0).max(100),
  /** Durchschnitt des jeweils letzten Versuchs je Quiz, `null` ohne Versuch. */
  quizAverage: z.number().int().min(0).max(100).nullable(),
  lastActivityAt: z.iso.datetime(),
});
export type StudentStats = z.infer<typeof studentStatsSchema>;

export const questionDifficultySchema = z.object({
  questionId: z.string(),
  prompt: z.string(),
  answered: z.number().int(),
  wrong: z.number().int(),
  wrongPercent: z.number().int().min(0).max(100),
  /** Häufigste falsche Antwort (Text), `null`, wenn niemand falsch lag. */
  commonWrongAnswer: z.string().nullable(),
});
export type QuestionDifficulty = z.infer<typeof questionDifficultySchema>;

export const courseDashboardSchema = z.object({
  course: z.object({ id: z.uuid(), title: z.string(), section: z.string() }),
  studentCount: z.number().int(),
  lessons: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      published: z.boolean(),
      completedCount: z.number().int(),
    }),
  ),
  students: z.array(studentStatsSchema),
  quizzes: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      lessonTitle: z.string(),
      attemptCount: z.number().int(),
      studentCount: z.number().int(),
      averagePercent: z.number().int().min(0).max(100).nullable(),
      hardest: z.array(questionDifficultySchema),
    }),
  ),
});
export type CourseDashboard = z.infer<typeof courseDashboardSchema>;
