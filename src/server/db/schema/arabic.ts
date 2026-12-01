// Bereich "Arabisch lesen": Aussprache-Bibliothek und Übungen.
// Siehe Datenmodell in CLAUDE.md.
import {
  bigint,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { exerciseTypes } from "@/shared/schemas/exercises";
import { users } from "./auth";
import { createdAt, updatedAt } from "./columns";
import { lessons } from "./content";

// Aussprache-Bibliothek: eine Audio-Aufnahme je arabischem Text (Buchstabe,
// Silbe, Wort). Jede Stelle, die arabischen Text zeigt, schlägt hier nach – eine
// Silbe wird also einmal aufgenommen und überall abgespielt.
export const pronunciations = pgTable("pronunciations", {
  id: uuid().primaryKey().defaultRandom(),
  // Normalisierter Text (siehe `pronunciationKey` in src/shared/harakat.ts) –
  // eindeutig: je Text genau eine Aufnahme.
  text: text().notNull().unique(),
  storageKey: text().notNull().unique(),
  // Der Typ, den die Prüfung der ersten Bytes bestätigt hat.
  mimeType: text().notNull(),
  sizeBytes: bigint({ mode: "number" }).notNull(),
  // SET NULL: Wird das Konto gelöscht, bleibt die Aufnahme erhalten.
  uploadedById: text().references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const exerciseType = pgEnum("exercise_type", exerciseTypes);

// Übungen einer Lektion. Die Inhalte stehen als JSON in `data`; ihre Form hängt
// von `type` ab und wird mit zod geprüft (src/shared/schemas/exercises.ts) –
// beim Speichern und beim Lesen. jsonb statt json: Postgres speichert es
// binär und kann es durchsuchen.
// Doku: https://www.postgresql.org/docs/current/datatype-json.html
export const exercises = pgTable(
  "exercises",
  {
    id: uuid().primaryKey().defaultRandom(),
    // RESTRICT: Eine Lektion mit Übungen kann nicht gelöscht werden (wie bei Dateien).
    lessonId: uuid()
      .notNull()
      .references(() => lessons.id, { onDelete: "restrict" }),
    type: exerciseType().notNull(),
    title: text().notNull(),
    data: jsonb().notNull(),
    sortOrder: integer().notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.lessonId, t.sortOrder)],
);
