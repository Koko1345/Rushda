import "dotenv/config";
import { defineConfig } from "drizzle-kit";

// drizzle-kit läuft außerhalb von Next.js und liest die `.env` deshalb selbst (über dotenv).
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL fehlt in der .env");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  // Felder heißen im Code `createdAt`, in der Datenbank `created_at`.
  casing: "snake_case",
  dbCredentials: { url: databaseUrl },
});
