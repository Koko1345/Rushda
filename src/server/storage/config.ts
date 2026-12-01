import "server-only";
import { z } from "zod";

// Konfiguration des S3-kompatiblen Speichers (lokal Garage, später z. B. Hetzner).
// Eigenes Schema, das erst beim ersten Speicherzugriff geprüft wird – so laufen
// Teile ohne Speicher (z. B. `pnpm db:seed`) auch ohne diese Variablen.

const storageEnvSchema = z.object({
  // Adresse, unter der der SERVER den Speicher erreicht.
  S3_ENDPOINT: z.url(),
  // Adresse, unter der der BROWSER den Speicher erreicht (für signierte URLs).
  // Lokal gleich; auf einem Server ggf. eine öffentliche Domain.
  // (Leere Zeile "S3_PUBLIC_ENDPOINT=" in der .env zählt als "nicht gesetzt".)
  S3_PUBLIC_ENDPOINT: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.url().optional(),
  ),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  // Präfix für alle Schlüssel, z. B. "e2e/" für die E2E-Tests. Leer = keiner.
  S3_KEY_PREFIX: z
    .string()
    .regex(/^([a-z0-9-]+\/)?$/, 'Nur z. B. "e2e/" oder leer.')
    .default(""),
  // Webseiten, die direkt in den Speicher hochladen dürfen (CORS), kommagetrennt.
  S3_CORS_ORIGINS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url())),
});

export type StorageConfig = z.infer<typeof storageEnvSchema>;

let cached: StorageConfig | undefined;

export function storageConfig(): StorageConfig {
  cached ??= storageEnvSchema.parse(process.env);
  return cached;
}
