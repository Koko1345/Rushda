// Richtet den Speicher-Bucket ein: CORS für Browser-Uploads und eine Ablaufregel
// für abgebrochene Uploads. Aufruf im Projektordner:  pnpm storage:setup
// Einmal nach dem ersten `docker compose up -d` – und wenn sich S3_CORS_ORIGINS ändert.
import { configureBucket } from "@/server/storage/setup";

configureBucket()
  .then(({ corsOrigins, lifecycleRules }) => {
    console.log("✓ Speicher eingerichtet.");
    console.log(`  CORS erlaubt für: ${corsOrigins?.join(", ")}`);
    for (const rule of lifecycleRules ?? []) {
      console.log(`  Ablaufregel: ${rule}`);
    }
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(
      `✗ ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  });
