// Lernfortschritt und Quizze (Phase 5). Siehe Datenmodell in CLAUDE.md.
import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { QuizData } from "@/shared/schemas/quizzes";
import { users } from "./auth";
import { createdAt, updatedAt } from "./columns";
import { lessons } from "./content";

// Ein Häkchen "Lektion abgeschlossen" je Nutzer und Lektion. Der
// zusammengesetzte Primärschlüssel verhindert doppelte Einträge.
// CASCADE auf beiden Seiten: Fortschritt ist kein Inhalt – er soll weder das
// Löschen eines Kontos noch das einer Lektion blockieren.
export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid()
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    completedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
);

// Persönliche Notiz zu einer Lektion – eine je Nutzer und Lektion, streng
// privat (niemand sonst liest sie, auch kein Admin in der Oberfläche).
// CASCADE wie beim Fortschritt: Notizen blockieren kein Löschen.
export const lessonNotes = pgTable(
  "lesson_notes",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid()
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    body: text().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.lessonId] }),
    // "Meine Notizen": zuletzt bearbeitete zuerst.
    index().on(t.userId, t.updatedAt),
  ],
);

// Höchstens ein Quiz je Lektion (lessonId eindeutig). Die Fragen stehen als
// JSON in `questions` (Form: src/shared/schemas/quizzes.ts, mit zod geprüft).
export const quizzes = pgTable("quizzes", {
  id: uuid().primaryKey().defaultRandom(),
  // RESTRICT: Eine Lektion mit Quiz kann nicht gelöscht werden.
  lessonId: uuid()
    .notNull()
    .unique()
    .references(() => lessons.id, { onDelete: "restrict" }),
  title: text().notNull(),
  questions: jsonb().$type<QuizData["questions"]>().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// Jeder abgegebene Versuch. `snapshot` = die Fragen (mit Lösung) zum Zeitpunkt
// der Abgabe: Ändert ein Lehrer das Quiz später, bleibt der Versuch verständlich.
export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid().primaryKey().defaultRandom(),
    quizId: uuid()
      .notNull()
      .references(() => quizzes.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    answers: jsonb().$type<Record<string, string>>().notNull(),
    snapshot: jsonb().$type<QuizData["questions"]>().notNull(),
    score: integer().notNull(),
    total: integer().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.userId, t.quizId, t.createdAt)],
);

// ── Karteikarten und Tagesziel ───────────────────────────────────────────

// Eigene Karten von Lehrern zu einer Lektion (z. B. Vokabeln, Fachbegriffe).
// RESTRICT wie bei Übungen: Eine Lektion mit Karten lässt sich nicht löschen.
export const flashcards = pgTable(
  "flashcards",
  {
    id: uuid().primaryKey().defaultRandom(),
    lessonId: uuid()
      .notNull()
      .references(() => lessons.id, { onDelete: "restrict" }),
    front: text().notNull(),
    back: text().notNull(),
    // Arabischer Text für die Aussprache-Bibliothek (optional).
    audioText: text(),
    sortOrder: integer().notNull().default(0),
    createdById: text().references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.lessonId, t.sortOrder)],
);

// Stand jeder Karte je Nutzer (Leitner-Fach, nächster Termin). Karten werden
// über einen Schlüssel erkannt ("letter:ba", "text:بَ", "card:<id>",
// "quiz:<quizId>:<frageId>") – sie entstehen aus Übungen, Lehrer-Karten und
// falsch beantworteten Quizfragen. `dueOn` ist ein Kalendertag (Europe/Berlin).
export const flashcardProgress = pgTable(
  "flashcard_progress",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cardKey: text().notNull(),
    box: integer().notNull(),
    dueOn: date({ mode: "string" }).notNull(),
    reviewCount: integer().notNull().default(0),
    firstReviewedOn: date({ mode: "string" }).notNull(),
    lastReviewedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.cardKey] }),
    index().on(t.userId, t.dueOn),
  ],
);

// Persönliches Tagesziel (Lernschritte pro Tag). Ohne Eintrag gilt 10.
export const learningGoals = pgTable("learning_goals", {
  userId: text()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  dailyGoal: integer().notNull(),
  updatedAt: updatedAt(),
});

// Lernschritte je Tag (Europe/Berlin): Karte wiederholt, Lektion
// abgeschlossen, Quiz abgegeben. `goal` = Ziel an diesem Tag – so bleibt die
// Serie richtig, auch wenn man das Ziel später ändert.
export const dailyActivity = pgTable(
  "daily_activity",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: date({ mode: "string" }).notNull(),
    steps: integer().notNull().default(0),
    goal: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);
