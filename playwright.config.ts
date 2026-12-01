import { defineConfig, devices } from "@playwright/test";

// Werte aus der `.env` lesen (Datenbank-Zugang, BETTER_AUTH_SECRET …).
try {
  process.loadEnvFile(".env");
} catch {
  // keine .env – z. B. in CI, dort kommen die Variablen aus der Umgebung
}

// Eigene Test-Datenbank: gleicher Postgres-Server, Name mit Endung "_e2e".
// Sie wird vor jedem Lauf neu angelegt (scripts/e2e-setup.ts) – die
// Entwicklungsdatenbank wird nie angefasst.
function e2eDatabaseUrl() {
  const devUrl = process.env.DATABASE_URL;
  if (!devUrl) {
    throw new Error("DATABASE_URL fehlt (siehe .env.example).");
  }
  const url = new URL(devUrl);
  url.pathname = `${url.pathname}_e2e`;
  return url.toString();
}

// Eigener Port, damit ein laufendes `pnpm dev` (Port 3000) nicht stört.
const port = 3100;
const baseURL = `http://localhost:${port}`;

// Doku: https://playwright.dev/docs/test-configuration
export default defineConfig({
  testDir: "./e2e",
  // Alle Tests teilen sich eine Datenbank → nacheinander statt parallel.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "de-DE",
    // Bei Fehlschlag: Ablauf aufzeichnen (ansehen mit `pnpm exec playwright show-trace`).
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // Handy (Roadmap Phase 4: "auch auf dem Handy") – nur `*mobile.spec.ts`:
    // Sie ändern höchstens Daten frisch registrierter Konten. WebKit ist die Engine von Safari auf dem iPhone;
    // einmalig installieren: `pnpm exec playwright install webkit`.
    {
      name: "pixel-7",
      use: { ...devices["Pixel 7"] },
      testMatch: /mobile\.spec\.ts$/,
    },
    {
      name: "iphone-13",
      use: { ...devices["iPhone 13"] },
      testMatch: /mobile\.spec\.ts$/,
    },
  ],
  // 1. Test-Datenbank neu aufsetzen, 2. Produktions-Build, 3. Testserver starten.
  // Docker (Postgres) muss laufen.
  // Bewusst `next build` + `next start` statt `next dev`: Der Dev-Server
  // kompiliert jede Seite erst beim ersten Aufruf (und lädt dabei per Hot
  // Reload neu) – mit kaltem Cache brachen dadurch einzelne Navigationen ab.
  // So testen wir außerdem genau das, was später live läuft.
  webServer: {
    command: `pnpm exec tsx --conditions=react-server scripts/e2e-setup.ts && pnpm exec next build && pnpm exec next start --port ${port}`,
    // Eine Datei ohne Datenbankzugriff – "bereit", sobald Next.js antwortet.
    url: `${baseURL}/favicon.ico`,
    // Immer frisch starten, damit die Datenbank sicher zurückgesetzt ist.
    reuseExistingServer: false,
    // Setup + Build dauern zusammen etwa 1–2 Minuten.
    timeout: 300_000,
    env: {
      DATABASE_URL: e2eDatabaseUrl(),
      BETTER_AUTH_URL: baseURL,
      NEXT_DIST_DIR: ".next-e2e",
      // Testdateien liegen im Speicher getrennt unter "e2e/" (wird vor jedem Lauf geleert).
      S3_KEY_PREFIX: "e2e/",
    },
  },
});
