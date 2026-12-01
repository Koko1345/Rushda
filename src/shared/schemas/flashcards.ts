import { z } from "zod";
import { containsArabic } from "@/shared/arabic";
import { dailyGoalOptions, reviewRatings } from "@/shared/flashcards";
import { pronunciationKey } from "@/shared/harakat";

// Karteikarten und Tagesziel – Ein- und Ausgaben für Website und (spätere) App.

/** Lehrer-Karte anlegen/ändern. */
export const flashcardInputSchema = z.object({
  front: z
    .string("Vorderseite fehlt.")
    .trim()
    .min(1, "Vorderseite fehlt.")
    .max(300, "Höchstens 300 Zeichen."),
  back: z
    .string("Rückseite fehlt.")
    .trim()
    .min(1, "Rückseite fehlt.")
    .max(500, "Höchstens 500 Zeichen."),
  // Optional: arabischer Text, dessen Aufnahme abgespielt wird. Fehlt er oder
  // ist er leer → null; sonst normalisiert wie in der Aussprache-Bibliothek.
  audioText: z
    .preprocess(
      (value) => (value == null ? "" : value),
      z
        .string()
        .transform(pronunciationKey)
        .pipe(
          z
            .string()
            .max(60, "Höchstens 60 Zeichen.")
            .refine(
              (text) => text === "" || containsArabic(text),
              "Muss arabische Schrift enthalten.",
            ),
        ),
    )
    .transform((text) => (text === "" ? null : text)),
});
export type FlashcardInput = z.infer<typeof flashcardInputSchema>;

export const editorFlashcardSchema = z.object({
  id: z.uuid(),
  front: z.string(),
  back: z.string(),
  audioText: z.string().nullable(),
});
export type EditorFlashcard = z.infer<typeof editorFlashcardSchema>;

export const reviewInputSchema = z.object({
  cardKey: z.string("Karte fehlt.").min(1).max(300),
  rating: z.enum(reviewRatings, "Bitte bewerte die Karte."),
});

export const reviewCardSchema = z.object({
  key: z.string(),
  source: z.enum(["letter", "text", "teacher", "quiz"]),
  front: z.string(),
  back: z.string(),
  frontArabic: z.boolean(),
  audioUrl: z.url().nullable(),
  lessonTitle: z.string(),
});
export type ReviewCard = z.infer<typeof reviewCardSchema>;

export const reviewSessionSchema = z.object({
  cards: z.array(reviewCardSchema),
  dueCount: z.number().int(),
  newCount: z.number().int(),
  totalCards: z.number().int(),
});
export type ReviewSession = z.infer<typeof reviewSessionSchema>;

export const goalInputSchema = z.object({
  dailyGoal: z.coerce
    .number("Bitte wähle ein Tagesziel.")
    .refine(
      (value) => (dailyGoalOptions as readonly number[]).includes(value),
      `Erlaubt sind ${dailyGoalOptions.join(", ")}.`,
    ),
});

export const goalStatusSchema = z.object({
  dailyGoal: z.number().int(),
  today: z.number().int(),
  reached: z.boolean(),
  streak: z.number().int(),
});
export type GoalStatus = z.infer<typeof goalStatusSchema>;
