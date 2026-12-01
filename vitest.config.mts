import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Versteht den Import-Alias `@/…` aus tsconfig.json.
    tsconfigPaths: true,
    alias: {
      // `server-only` wirft außerhalb von Next.js einen Fehler. In Tests laufen wir
      // ohnehin auf dem Server, deshalb ersetzen wir es durch die leere Variante.
      "server-only": fileURLToPath(
        new URL("./node_modules/server-only/empty.js", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
  },
});
