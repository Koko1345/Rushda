import { z } from "zod";
import { viewerPollSchema } from "@/shared/schemas/community";

// Lern-Feed: Beiträge von Lehrern (und Admin), Lehrer-Kanäle, Folgen,
// "Hilfreich", "Merken". Ein-/Ausgaben für Website und spätere App.

export const postTypes = ["TEXT", "VIDEO", "IMAGE", "AUDIO"] as const;
export type PostType = (typeof postTypes)[number];

export const postStatuses = ["DRAFT", "PUBLISHED"] as const;
export type PostStatus = (typeof postStatuses)[number];

export const postTypeLabels: Record<PostType, string> = {
  TEXT: "Text",
  VIDEO: "Video",
  IMAGE: "Bild",
  AUDIO: "Audio",
};

// ── Eingaben ─────────────────────────────────────────────────────────────

const optionalUuid = z
  .union([z.uuid(), z.literal(""), z.null()])
  .transform((value) => (value ? value : null))
  .default(null);

export const postInputSchema = z.object({
  sectionId: z.uuid("Bitte wähle einen Bereich."),
  title: z
    .string("Bitte gib einen Titel ein.")
    .trim()
    .min(1, "Bitte gib einen Titel ein.")
    .max(140, "Der Titel darf höchstens 140 Zeichen lang sein."),
  body: z
    .string()
    .max(20_000, "Der Text ist zu lang (höchstens 20.000 Zeichen).")
    .default(""),
  /** Optional: „Passt zu Lektion …“ */
  lessonId: optionalUuid,
});
export type PostInput = z.input<typeof postInputSchema>;

export const teacherBioSchema = z
  .string()
  .trim()
  .max(600, "Höchstens 600 Zeichen.")
  .default("");

export const toggleSchema = z.boolean("Bitte true oder false angeben.");

/** Filter des Feeds: alle, nur gefolgte Lehrer, ein Bereich oder ein Kanal. */
export const feedFilterSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("all") }),
  z.object({ kind: z.literal("following") }),
  z.object({ kind: z.literal("section"), slug: z.string().max(80) }),
  z.object({ kind: z.literal("author"), slug: z.string().max(80) }),
]);
export type FeedFilter = z.infer<typeof feedFilterSchema>;

// ── Ausgaben ─────────────────────────────────────────────────────────────

const authorSchema = z.object({ name: z.string(), slug: z.string() });
const sectionRefSchema = z.object({ slug: z.string(), title: z.string() });

/**
 * Ein Beitrag im Feed. Für Besucher nur als Vorschau (`full: false`): Titel,
 * Lehrer, Bereich – ohne Text, Medium und Reaktionen.
 */
export const feedPostSchema = z.object({
  id: z.uuid(),
  type: z.enum(postTypes),
  title: z.string(),
  author: authorSchema,
  section: sectionRefSchema,
  publishedAt: z.iso.datetime(),
  full: z.boolean(),
  body: z.string().nullable(),
  media: z
    .object({ url: z.url(), mimeType: z.string(), sizeBytes: z.number() })
    .nullable(),
  lesson: z.object({ title: z.string(), href: z.string() }).nullable(),
  helpfulCount: z.number().int(),
  /** Anzahl sichtbarer Fragen/Kommentare (Besucher: 0). */
  commentCount: z.number().int(),
  /** Frage der Woche (falls vorhanden; Besucher: `null`). */
  poll: viewerPollSchema.nullable(),
  helpfulByMe: z.boolean(),
  bookmarkedByMe: z.boolean(),
  /** Nur für Verfasser/Admin: ausgeblendet durch die Moderation. */
  hidden: z.boolean(),
  canEdit: z.boolean(),
});
export type FeedPost = z.infer<typeof feedPostSchema>;

export const feedPageSchema = z.object({
  posts: z.array(feedPostSchema),
  /** Für "Mehr laden" – `null`, wenn es keine weiteren Beiträge gibt. */
  nextCursor: z.string().nullable(),
  /** Besucher sehen nur eine kurze Vorschau. */
  teaser: z.boolean(),
});
export type FeedPage = z.infer<typeof feedPageSchema>;

export const teacherChannelSchema = z.object({
  name: z.string(),
  slug: z.string(),
  bio: z.string(),
  courses: z.array(
    z.object({ title: z.string(), href: z.string(), section: z.string() }),
  ),
  postCount: z.number().int(),
  followerCount: z.number().int(),
  followedByMe: z.boolean(),
  /** Darf der angemeldete Nutzer folgen? (nicht sich selbst, nicht als Besucher) */
  canFollow: z.boolean(),
  isMe: z.boolean(),
});
export type TeacherChannel = z.infer<typeof teacherChannelSchema>;
