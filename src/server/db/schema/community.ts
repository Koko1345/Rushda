// Lern-Feed: Lehrer-Kanäle, Beiträge, Folgen, "Hilfreich", "Merken".
// Siehe Datenmodell in CLAUDE.md.
import {
  bigint,
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import {
  notificationTypes,
  type Poll,
  reportReasons,
  reportStatuses,
} from "@/shared/schemas/community";
import { postStatuses, postTypes } from "@/shared/schemas/posts";
import { users } from "./auth";
import { createdAt, updatedAt } from "./columns";
import { searchDocument, tsvector } from "./search";
import { lessons, sections } from "./content";

export const postType = pgEnum("post_type", postTypes);
export const postStatus = pgEnum("post_status", postStatuses);

// Öffentliches Profil eines Lehrers (oder Admins), der Beiträge veröffentlicht:
// Adresse /lehrer/<slug> und eine Kurzbeschreibung.
export const teacherProfiles = pgTable("teacher_profiles", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  slug: text().notNull().unique(),
  bio: text().notNull().default(""),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// Ein Beitrag. Höchstens ein Medium (Video, Bild oder Audio) – es liegt wie
// Lektionsdateien privat im Speicher (`mediaStorageKey`, zufällige ID).
export const posts = pgTable(
  "posts",
  {
    id: uuid().primaryKey().defaultRandom(),
    // RESTRICT: Ein Konto mit Beiträgen kann nicht einfach verschwinden – seine
    // Dateien lägen sonst verwaist im Speicher.
    authorId: text()
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    // RESTRICT: Ein Bereich mit Beiträgen lässt sich nicht löschen.
    sectionId: uuid()
      .notNull()
      .references(() => sections.id, { onDelete: "restrict" }),
    // SET NULL: Wird die Lektion gelöscht, bleibt der Beitrag – ohne Verweis.
    lessonId: uuid().references(() => lessons.id, { onDelete: "set null" }),
    type: postType().notNull().default("TEXT"),
    title: text().notNull(),
    body: text().notNull().default(""),
    mediaStorageKey: text().unique(),
    mediaMimeType: text(),
    mediaSizeBytes: bigint({ mode: "number" }),
    // Frage der Woche (optional): Antwortmöglichkeiten + Lösung, mit zod geprüft.
    poll: jsonb().$type<Poll>(),
    status: postStatus().notNull().default("DRAFT"),
    publishedAt: timestamp({ withTimezone: true }),
    // Moderation: vom Admin ausgeblendet (nur noch für Verfasser/Admin sichtbar).
    hiddenAt: timestamp({ withTimezone: true }),
    hiddenReason: text(),
    hiddenById: text().references(() => users.id, { onDelete: "set null" }),
    searchVector: tsvector().generatedAlwaysAs(
      searchDocument([
        ["title", "A"],
        ["body", "B"],
      ]),
    ),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Für den Feed: neueste veröffentlichte zuerst.
    index().on(t.status, t.publishedAt, t.id),
    index().on(t.authorId, t.createdAt),
    index().on(t.sectionId, t.publishedAt),
    index().using("gin", t.searchVector),
  ],
);

export const follows = pgTable(
  "follows",
  {
    followerId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    teacherId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.followerId, t.teacherId] }),
    index().on(t.teacherId),
  ],
);

// "Hilfreich" – höchstens einmal je Nutzer und Beitrag.
export const postReactions = pgTable(
  "post_reactions",
  {
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId] })],
);

// "Merken"
export const postBookmarks = pgTable(
  "post_bookmarks",
  {
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.userId] }),
    index().on(t.userId, t.createdAt),
  ],
);

// ── Paket 2 ──────────────────────────────────────────────────────────────

// Fragen und Kommentare unter Beiträgen – eine Ebene Antworten (`parentId`).
// Lehrer des Beitrags und Admin dürfen ein Medium (z. B. Erklärvideo) anhängen.
export const postComments = pgTable(
  "post_comments",
  {
    id: uuid().primaryKey().defaultRandom(),
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    authorId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Antworten auf einen gelöschten Kommentar verschwinden mit (CASCADE).
    parentId: uuid().references((): AnyPgColumn => postComments.id, {
      onDelete: "cascade",
    }),
    body: text().notNull(),
    mediaStorageKey: text().unique(),
    mediaMimeType: text(),
    mediaSizeBytes: bigint({ mode: "number" }),
    isTeacherAnswer: boolean().notNull().default(false),
    editedAt: timestamp({ withTimezone: true }),
    hiddenAt: timestamp({ withTimezone: true }),
    hiddenReason: text(),
    hiddenById: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.postId, t.createdAt),
    index().on(t.authorId, t.createdAt),
  ],
);

export const reportReason = pgEnum("report_reason", reportReasons);
export const reportStatus = pgEnum("report_status", reportStatuses);

// Meldungen (Digital Services Act: Meldeweg). Genau eines von postId/commentId.
export const reports = pgTable(
  "reports",
  {
    id: uuid().primaryKey().defaultRandom(),
    postId: uuid().references(() => posts.id, { onDelete: "cascade" }),
    commentId: uuid().references(() => postComments.id, {
      onDelete: "cascade",
    }),
    reporterId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: reportReason().notNull(),
    details: text().notNull().default(""),
    status: reportStatus().notNull().default("OPEN"),
    resolvedById: text().references(() => users.id, { onDelete: "set null" }),
    resolvedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.status, t.createdAt)],
);

// Antworten auf die Frage der Woche – eine je Nutzer.
export const postPollAnswers = pgTable(
  "post_poll_answers",
  {
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    optionId: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId] })],
);

export const notificationType = pgEnum("notification_type", notificationTypes);

// Benachrichtigungen in der Seite (Glocke) – keine E-Mails, keine Push-Nachrichten.
export const notifications = pgTable(
  "notifications",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: notificationType().notNull(),
    actorId: text().references(() => users.id, { onDelete: "set null" }),
    postId: uuid().references(() => posts.id, { onDelete: "cascade" }),
    commentId: uuid().references(() => postComments.id, {
      onDelete: "cascade",
    }),
    /** Zusatztext, z. B. die Begründung beim Ausblenden. */
    detail: text(),
    readAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.userId, t.createdAt)],
);
