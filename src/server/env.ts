import "server-only";
import { z } from "zod";

// Alle Umgebungsvariablen, die der Server braucht, an einer Stelle prüfen.
// Fehlt etwas in der `.env`, bricht die App mit einer klaren Meldung ab,
// statt später mit einem unverständlichen Fehler.
const envSchema = z.object({
  DATABASE_URL: z.url(),
  // Schlüssel zum Signieren von Sessions/Tokens. Mindestens 32 Zeichen.
  BETTER_AUTH_SECRET: z.string().min(32),
  // Öffentliche Adresse der App, z. B. http://localhost:3000
  BETTER_AUTH_URL: z.url(),
});

export const env = envSchema.parse(process.env);
