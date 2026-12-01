import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/server/db";
import type { HealthResponse } from "@/shared/schemas/health";

// Öffentlicher Endpunkt ohne Anmeldung: Es gibt keine Session/Rolle zu prüfen und
// keine Eingaben zu validieren. Die Antwort verrät absichtlich keine Fehlerdetails.
export async function getHealth(): Promise<HealthResponse> {
  try {
    await db.execute(sql`select 1`);
    return { status: "ok", database: "up" };
  } catch {
    return { status: "degraded", database: "down" };
  }
}
