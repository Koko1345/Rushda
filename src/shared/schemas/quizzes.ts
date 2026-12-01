import { z } from "zod";

// Quizze (Phase 5): höchstens eins pro Lektion, Multiple Choice mit genau einer
// richtigen Antwort je Frage. Anders als bei den Übungen bewertet der SERVER –
// die richtigen Antworten verlassen ihn erst nach dem Abgeben.

const unique = <T>(values: T[]) => new Set(values).size === values.length;

/** Kennungen für Fragen und Antworten (vom Editor erzeugt, z. B. UUIDs). */
const itemIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9-]{1,40}$/, "Ungültige Kennung.");

export const quizOptionSchema = z.object({
  id: itemIdSchema,
  text: z
    .string("Antwort fehlt.")
    .trim()
    .min(1, "Antwort fehlt.")
    .max(200, "Höchstens 200 Zeichen."),
});

export const quizQuestionSchema = z
  .object({
    id: itemIdSchema,
    prompt: z
      .string("Frage fehlt.")
      .trim()
      .min(1, "Frage fehlt.")
      .max(500, "Höchstens 500 Zeichen."),
    options: z
      .array(quizOptionSchema)
      .min(2, "Mindestens zwei Antworten.")
      .max(6, "Höchstens sechs Antworten.")
      .refine(
        (options) => unique(options.map((o) => o.id)),
        "Doppelte Antwort-Kennung.",
      )
      .refine(
        (options) => unique(options.map((o) => o.text)),
        "Zwei Antworten sind gleich.",
      ),
    correctOptionId: z.string("Bitte markiere die richtige Antwort."),
    explanation: z
      .string()
      .trim()
      .max(1000, "Höchstens 1000 Zeichen.")
      .default(""),
  })
  .refine((q) => q.options.some((o) => o.id === q.correctOptionId), {
    message: "Bitte markiere die richtige Antwort.",
    path: ["correctOptionId"],
  });

export const quizInputSchema = z.object({
  title: z
    .string("Bitte gib einen Titel ein.")
    .trim()
    .min(1, "Bitte gib einen Titel ein.")
    .max(120, "Der Titel darf höchstens 120 Zeichen lang sein."),
  questions: z
    .array(quizQuestionSchema)
    .min(1, "Mindestens eine Frage.")
    .max(50, "Höchstens 50 Fragen.")
    .refine(
      (questions) => unique(questions.map((q) => q.id)),
      "Doppelte Fragen-Kennung.",
    ),
});

export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export type QuizInput = z.input<typeof quizInputSchema>;
export type QuizData = z.infer<typeof quizInputSchema>;

// ── Für Website und App ──────────────────────────────────────────────────

/** Bisherige Ergebnisse des angemeldeten Nutzers. */
export const quizStatsSchema = z.object({
  attempts: z.number().int(),
  bestScore: z.number().int(),
  lastScore: z.number().int(),
  total: z.number().int(),
});
export type QuizStats = z.infer<typeof quizStatsSchema>;

/** Ein Quiz zum Beantworten – OHNE richtige Antworten und Erklärungen. */
export const viewerQuizSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  questions: z.array(
    z.object({
      id: z.string(),
      prompt: z.string(),
      options: z.array(z.object({ id: z.string(), text: z.string() })),
    }),
  ),
  /** `null` für Besucher oder wenn noch nie abgegeben. */
  myStats: quizStatsSchema.nullable(),
});
export type ViewerQuiz = z.infer<typeof viewerQuizSchema>;

/** Abgabe: Fragen-ID → gewählte Antwort-ID. */
export const quizSubmissionSchema = z.object({
  answers: z.record(itemIdSchema, itemIdSchema),
});

/** Auswertung nach dem Abgeben – jetzt mit Lösungen und Erklärungen. */
export const quizResultSchema = z.object({
  attemptId: z.uuid(),
  score: z.number().int(),
  total: z.number().int(),
  questions: z.array(
    z.object({
      id: z.string(),
      prompt: z.string(),
      options: z.array(z.object({ id: z.string(), text: z.string() })),
      chosenOptionId: z.string(),
      correctOptionId: z.string(),
      correct: z.boolean(),
      explanation: z.string(),
    }),
  ),
  stats: quizStatsSchema,
});
export type QuizResult = z.infer<typeof quizResultSchema>;

/** Ergebnisse eines Nutzers für die Profilseite. */
export const myQuizResultSchema = z.object({
  quizId: z.uuid(),
  title: z.string(),
  lesson: z.object({
    title: z.string(),
    href: z.string(),
  }),
  stats: quizStatsSchema,
  lastAttemptAt: z.iso.datetime(),
});
export type MyQuizResult = z.infer<typeof myQuizResultSchema>;
