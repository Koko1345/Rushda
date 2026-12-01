import { timestamp } from "drizzle-orm/pg-core";

// Gemeinsame Spalten für alle Tabellen.
export const createdAt = () =>
  timestamp({ withTimezone: true }).notNull().defaultNow();

export const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
