// Inhaltsstruktur: Bereich → Kurs → Lektion, plus Zuordnung Lehrer ↔ Kurs.
// Siehe Datenmodell in CLAUDE.md.
import {
  type AnyPgColumn,
  bigint,
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { materialTypes } from "@/shared/upload-config";
import { users } from "./auth";
import { createdAt, updatedAt } from "./columns";
import { searchDocument, tsvector } from "./search";

export const materialType = pgEnum("material_type", materialTypes);

export const sections = pgTable(
  "sections",
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    title: text().notNull(),
    titleAr: text(),
    description: text().notNull().default(""),
    sortOrder: integer().notNull().default(0),
    // Unterbereich von … (nur eine Ebene, z. B. Arabisch → Lesen). Ein Bereich
    // mit Unterbereichen lässt sich nicht löschen.
    parentId: uuid().references((): AnyPgColumn => sections.id, {
      onDelete: "restrict",
    }),
    // Volltextsuche (siehe ./search.ts) – berechnet die Datenbank selbst.
    searchVector: tsvector().generatedAlwaysAs(
      searchDocument([
        ["title", "A"],
        ["title_ar", "A"],
        ["description", "B"],
      ]),
    ),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().using("gin", t.searchVector), index().on(t.parentId)],
);

export const courses = pgTable(
  "courses",
  {
    id: uuid().primaryKey().defaultRandom(),
    // RESTRICT: Ein Bereich mit Kursen kann nicht gelöscht werden.
    sectionId: uuid()
      .notNull()
      .references(() => sections.id, { onDelete: "restrict" }),
    slug: text().notNull(),
    title: text().notNull(),
    description: text().notNull().default(""),
    published: boolean().notNull().default(false),
    sortOrder: integer().notNull().default(0),
    searchVector: tsvector().generatedAlwaysAs(
      searchDocument([
        ["title", "A"],
        ["description", "B"],
      ]),
    ),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Slug ist pro Bereich eindeutig (zwei Bereiche dürfen "grundlagen" haben).
    unique().on(t.sectionId, t.slug),
    index().on(t.sectionId, t.sortOrder),
    index().using("gin", t.searchVector),
  ],
);

export const lessons = pgTable(
  "lessons",
  {
    id: uuid().primaryKey().defaultRandom(),
    // RESTRICT: Ein Kurs mit Lektionen kann nicht gelöscht werden.
    courseId: uuid()
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    slug: text().notNull(),
    title: text().notNull(),
    // Kurzbeschreibung („was man in der Lektion macht“) für die Lektionskarten
    // auf der Level-Seite; leer = keine.
    summary: text().notNull().default(""),
    // Lernziel: ein Satz über dem Knopf „Lektion abgeschlossen“ (leer = keiner).
    goal: text().notNull().default(""),
    // Markdown
    content: text().notNull().default(""),
    published: boolean().notNull().default(false),
    // Probelektion: auch ohne Anmeldung vollständig lesbar.
    freePreview: boolean().notNull().default(false),
    sortOrder: integer().notNull().default(0),
    searchVector: tsvector().generatedAlwaysAs(
      searchDocument([
        ["title", "A"],
        ["content", "B"],
      ]),
    ),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique().on(t.courseId, t.slug),
    index().on(t.courseId, t.sortOrder),
    index().using("gin", t.searchVector),
  ],
);

// Welcher Lehrer darf welchen Kurs bearbeiten.
export const courseTeachers = pgTable(
  "course_teachers",
  {
    courseId: uuid()
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    // Zusammengesetzter Primärschlüssel: jedes Paar höchstens einmal.
    primaryKey({ columns: [t.courseId, t.userId] }),
    // Schnell "alle Kurse eines Lehrers" finden.
    index().on(t.userId),
  ],
);

// Dateien (PDF, Audio, Video, Bild) einer Lektion. Die Datei selbst liegt im
// S3-Speicher unter `storageKey` (zufällige ID, nie der Originalname).
export const materials = pgTable(
  "materials",
  {
    id: uuid().primaryKey().defaultRandom(),
    // RESTRICT: Eine Lektion mit Dateien kann nicht gelöscht werden – sonst
    // blieben die Dateien verwaist im Speicher liegen.
    lessonId: uuid()
      .notNull()
      .references(() => lessons.id, { onDelete: "restrict" }),
    type: materialType().notNull(),
    // Anzeigename, anfangs der Dateiname, änderbar.
    title: text().notNull(),
    storageKey: text().notNull().unique(),
    originalFilename: text().notNull(),
    // Der Typ, den die Prüfung der ersten Bytes bestätigt hat.
    mimeType: text().notNull(),
    // bigint: Videos bis 2 GB passen nicht in integer (max. 2.147.483.647).
    sizeBytes: bigint({ mode: "number" }).notNull(),
    // SET NULL: Wird das Konto gelöscht, bleibt die Datei für die Lektion erhalten.
    uploadedById: text().references(() => users.id, { onDelete: "set null" }),
    sortOrder: integer().notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.lessonId, t.sortOrder)],
);
