import { z } from "zod";

// Lern-Feed, Paket 2: Fragen/Kommentare, Melden, Frage der Woche,
// Benachrichtigungen. Ein-/Ausgaben für Website und spätere App.

/** Kommentare dürfen nur so lange nach dem Schreiben geändert werden. */
export const commentEditWindowMs = 5 * 60 * 1000;

// ── Kommentare ───────────────────────────────────────────────────────────

export const commentBodySchema = z
  .string("Bitte schreib etwas.")
  .trim()
  .min(1, "Bitte schreib etwas.")
  .max(2000, "Höchstens 2000 Zeichen.");

export const commentInputSchema = z.object({
  body: commentBodySchema,
  /** Antwort auf einen anderen Kommentar (nur eine Ebene tief). */
  parentId: z
    .union([z.uuid(), z.literal(""), z.null()])
    .transform((v) => (v ? v : null))
    .default(null),
});

const commentAuthorSchema = z.object({
  name: z.string(),
  /** Kanal-Slug, falls der Verfasser einen Kanal hat (Lehrer/Admin). */
  channelSlug: z.string().nullable(),
  isTeacher: z.boolean(),
});

export const viewerCommentSchema = z.object({
  id: z.uuid(),
  parentId: z.uuid().nullable(),
  author: commentAuthorSchema,
  body: z.string(),
  media: z
    .object({ url: z.url(), mimeType: z.string(), sizeBytes: z.number() })
    .nullable(),
  createdAt: z.iso.datetime(),
  edited: z.boolean(),
  /** Vom Lehrer des Beitrags als "Antwort des Lehrers" hervorgehoben. */
  isTeacherAnswer: z.boolean(),
  /** Nur für Verfasser/Admin sichtbar: von der Moderation ausgeblendet. */
  hidden: z.boolean(),
  canEdit: z.boolean(),
  /** Bis wann bearbeitet werden darf (ISO) – `null`, wenn nicht (mehr). */
  editableUntil: z.iso.datetime().nullable(),
  canDelete: z.boolean(),
  canMarkAnswer: z.boolean(),
  canReport: z.boolean(),
  canAttachMedia: z.boolean(),
});
export type ViewerComment = z.infer<typeof viewerCommentSchema>;

export const commentThreadSchema = z.object({
  comments: z.array(viewerCommentSchema),
  canComment: z.boolean(),
  /** Darf Videos/Bilder/Audio an eigene Antworten hängen (Lehrer des Beitrags, Admin). */
  canAttachMedia: z.boolean(),
});
export type CommentThread = z.infer<typeof commentThreadSchema>;

// ── Melden ───────────────────────────────────────────────────────────────

export const reportReasons = [
  "HARASSMENT",
  "MISINFORMATION",
  "SPAM",
  "OTHER",
] as const;
export type ReportReason = (typeof reportReasons)[number];

export const reportReasonLabels: Record<ReportReason, string> = {
  HARASSMENT: "Beleidigung oder Belästigung",
  MISINFORMATION: "Falsche oder irreführende Information",
  SPAM: "Spam oder Werbung",
  OTHER: "Etwas anderes",
};

export const reportStatuses = ["OPEN", "RESOLVED", "DISMISSED"] as const;
export type ReportStatus = (typeof reportStatuses)[number];

export const reportInputSchema = z.object({
  reason: z.enum(reportReasons, "Bitte wähle einen Grund."),
  details: z.string().trim().max(1000, "Höchstens 1000 Zeichen.").default(""),
});

export const moderationDecisionSchema = z.object({
  action: z.enum(["hide", "dismiss"]),
  /** Begründung für den Verfasser (Pflicht beim Ausblenden). */
  reason: z.string().trim().max(300, "Höchstens 300 Zeichen.").default(""),
});

// ── Frage der Woche ──────────────────────────────────────────────────────

const optionSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9-]{1,40}$/, "Ungültige Kennung."),
  text: z
    .string("Antwort fehlt.")
    .trim()
    .min(1, "Antwort fehlt.")
    .max(200, "Höchstens 200 Zeichen."),
});

export const pollSchema = z
  .object({
    options: z
      .array(optionSchema)
      .min(2, "Mindestens zwei Antworten.")
      .max(6, "Höchstens sechs Antworten.")
      .refine(
        (o) => new Set(o.map((x) => x.id)).size === o.length,
        "Doppelte Kennung.",
      )
      .refine(
        (o) => new Set(o.map((x) => x.text)).size === o.length,
        "Zwei Antworten sind gleich.",
      ),
    correctOptionId: z.string("Bitte markiere die richtige Antwort."),
    explanation: z
      .string()
      .trim()
      .max(1000, "Höchstens 1000 Zeichen.")
      .default(""),
  })
  .refine((p) => p.options.some((o) => o.id === p.correctOptionId), {
    message: "Bitte markiere die richtige Antwort.",
    path: ["correctOptionId"],
  });
export type Poll = z.infer<typeof pollSchema>;

/**
 * Die Frage der Woche, wie der Leser sie sieht. Lösung, Erklärung und
 * Verteilung gibt es erst NACH der eigenen Antwort (Verfasser/Admin: immer).
 */
export const viewerPollSchema = z.object({
  options: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      /** Anteil 0–100 – nur sichtbar, wenn die Ergebnisse sichtbar sind. */
      percent: z.number().int().nullable(),
    }),
  ),
  myAnswer: z.string().nullable(),
  correctOptionId: z.string().nullable(),
  explanation: z.string().nullable(),
  total: z.number().int(),
  resultsVisible: z.boolean(),
  canAnswer: z.boolean(),
});
export type ViewerPoll = z.infer<typeof viewerPollSchema>;

// ── Benachrichtigungen ───────────────────────────────────────────────────

export const notificationTypes = [
  "COMMENT_ON_MY_POST",
  "REPLY_TO_MY_COMMENT",
  "NEW_POST_FROM_FOLLOWED",
  "CONTENT_HIDDEN",
] as const;
export type NotificationType = (typeof notificationTypes)[number];

export const viewerNotificationSchema = z.object({
  id: z.uuid(),
  type: z.enum(notificationTypes),
  text: z.string(),
  href: z.string(),
  createdAt: z.iso.datetime(),
  read: z.boolean(),
});
export type ViewerNotification = z.infer<typeof viewerNotificationSchema>;

// ── Fragen-Übersicht für Lehrer ─────────────────────────────────────────

export const questionFilters = ["open", "all"] as const;
export type QuestionFilter = (typeof questionFilters)[number];
export const questionFilterSchema = z.enum(questionFilters).catch("open");

/** Eine Frage (oberster Kommentar) unter einem Beitrag des Lehrers. */
export const teacherQuestionSchema = z.object({
  id: z.uuid(),
  postId: z.uuid(),
  postTitle: z.string(),
  body: z.string(),
  author: z.string(),
  createdAt: z.iso.datetime(),
  answered: z.boolean(),
  replyCount: z.number().int(),
});
export type TeacherQuestion = z.infer<typeof teacherQuestionSchema>;
