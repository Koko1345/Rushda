import { z } from "zod";
import { makharijStances } from "@/shared/makharij";
import { audioMapSchema } from "@/shared/schemas/pronunciations";

// Die Buchstaben-Übersicht für Website und (spätere) App.

const formsSchema = z.object({
  isolated: z.string(),
  initial: z.string(),
  medial: z.string(),
  final: z.string(),
});

export const alphabetLetterSchema = z.object({
  id: z.string(),
  char: z.string(),
  name: z.string(),
  nameAr: z.string(),
  transliteration: z.string(),
  hint: z.string(),
  connectsToNext: z.boolean(),
  /** „Stark betont“ (خ ص ض غ ط ق ظ) – mit angehobener Zungenwurzel gesprochen. */
  heavy: z.boolean(),
  /** So sprichst du ihn / Nicht verwechseln mit / Gut zu wissen. */
  details: z.object({
    articulation: z.string(),
    confusions: z.array(z.string()),
    notes: z.array(z.string()),
  }),
  /** Makhraj: wo der Laut entsteht (Daten aus src/shared/makharij.ts). */
  makhraj: z
    .object({
      region: z.enum(["throat", "tongue", "lips", "cavity"]),
      place: z.string(),
      term: z.string(),
      description: z.string(),
      note: z.string().optional(),
      stance: z.enum(makharijStances),
    })
    .nullable(),
  forms: formsSchema,
  /** Grundsilben mit Fatha, Kasra, Damma und ihre Umschrift. */
  syllables: z.array(
    z.object({ text: z.string(), transliteration: z.string() }),
  ),
});

export const alphabetSchema = z.object({
  letters: z.array(alphabetLetterSchema),
  /** Aufnahmen: Text (Buchstabe oder Silbe) → signierte URL (noch mindestens 1 Stunde gültig). */
  audio: audioMapSchema,
});

export type AlphabetLetter = z.infer<typeof alphabetLetterSchema>;
export type Alphabet = z.infer<typeof alphabetSchema>;
