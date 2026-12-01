import { z } from "zod";
import { searchMaxLength, searchMinLength } from "@/shared/search";

// Suche über Bereiche, Kurse, Lektionen und Beiträge – Website und (spätere) App.

export const searchInputSchema = z.object({
  q: z
    .string("Bitte gib einen Suchbegriff ein.")
    .trim()
    .min(searchMinLength, `Bitte mindestens ${searchMinLength} Zeichen.`)
    .max(searchMaxLength, `Höchstens ${searchMaxLength} Zeichen.`),
});

/**
 * Textausschnitt mit Treffern: Treffer stehen zwischen ⟦ und ⟧ (keine HTML-
 * Tags – so kann nichts eingeschleust werden; die Oberfläche markiert sie).
 * `null`, wenn der Text für den Nutzer nicht lesbar ist (z. B. Besucher).
 */
const snippetSchema = z.string().nullable();

export const searchResultsSchema = z.object({
  query: z.string(),
  sections: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      titleAr: z.string().nullable(),
      description: z.string(),
    }),
  ),
  courses: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      sectionSlug: z.string(),
      sectionTitle: z.string(),
      description: z.string(),
    }),
  ),
  lessons: z.array(
    z.object({
      slug: z.string(),
      title: z.string(),
      courseSlug: z.string(),
      courseTitle: z.string(),
      sectionSlug: z.string(),
      freePreview: z.boolean(),
      snippet: snippetSchema,
    }),
  ),
  posts: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      author: z.string(),
      snippet: snippetSchema,
    }),
  ),
});
export type SearchResults = z.infer<typeof searchResultsSchema>;

export const highlightStart = "⟦";
export const highlightEnd = "⟧";
