// Datenbankschema (Tabellen) für Drizzle – je Themenbereich eine Datei in `./schema/`.
// Nach jeder Änderung: `pnpm db:generate` (Migration erzeugen), dann `pnpm db:migrate`.
export * from "./schema/auth";
export * from "./schema/content";
export * from "./schema/arabic";
export * from "./schema/learning";
export * from "./schema/community";
