import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/server/env";
import * as schema from "./schema";

// Im Entwicklungsmodus lädt Next.js Module bei jeder Änderung neu. Ohne diesen
// Zwischenspeicher würde jedes Neuladen eine weitere Datenbankverbindung öffnen.
const globalForDb = globalThis as unknown as {
  client: postgres.Sql | undefined;
};

const client = globalForDb.client ?? postgres(env.DATABASE_URL);

if (process.env.NODE_ENV !== "production") {
  globalForDb.client = client;
}

export const db = drizzle(client, { schema, casing: "snake_case" });
