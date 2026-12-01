// Richtet das Projekt auf einem neuen Rechner in EINEM Schritt ein (lokale
// Entwicklung): `pnpm dev:setup` im Projektordner, nach `pnpm install`.
//
// 1. prüft Node (≥ 24) und Docker (Docker Desktop muss laufen)
// 2. legt die `.env` an – aus `.env.example`, mit automatisch erzeugten,
//    gültigen Zufallswerten (Garage braucht feste Formate). Eine vorhandene
//    `.env` bleibt; nur fehlende oder „change-me“-Werte werden ergänzt.
//    Ist der Postgres- bzw. Speicher-Port belegt, wird ein freier genommen.
// 3. startet Postgres und Garage (`docker compose up -d --wait`)
// 4. Migrationen, Speicher-Bucket, Startdaten, Testkonten, Platzhalter-Töne
//
// Mehrfach ausführbar. Nie in Produktion (legt Testkonten an).
// (Bewusst nicht `pnpm setup` – das ist ein eingebauter pnpm-Befehl.)
import { execSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";

const hex = (bytes: number) => randomBytes(bytes).toString("hex");

function fail(message: string): never {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

function step(title: string) {
  console.log(`\n▶ ${title}`);
}

/** Führt einen Befehl aus und zeigt seine Ausgabe; bricht bei Fehler ab. */
function run(command: string, hint?: string) {
  const result = spawnSync(command, { stdio: "inherit", shell: true });
  if (result.status !== 0) {
    fail(`„${command}“ ist fehlgeschlagen.${hint ? `\n  ${hint}` : ""}`);
  }
}

/** "free" | "busy" | "unsupported" (z. B. kein IPv6 auf diesem Rechner). */
function tryListen(
  port: number,
  host: string,
): Promise<"free" | "busy" | "unsupported"> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", (error: NodeJS.ErrnoException) =>
      resolve(
        error.code === "EADDRINUSE" || error.code === "EACCES"
          ? "busy"
          : "unsupported",
      ),
    );
    server.once("listening", () => server.close(() => resolve("free")));
    server.listen(port, host);
  });
}

/**
 * Frei nur, wenn der Port auf 127.0.0.1, allen IPv4-Adressen UND (falls es
 * IPv6 gibt) ::1 und :: frei ist. Unter Windows lässt sich 127.0.0.1 oft noch
 * belegen, obwohl ein anderer Dienst (z. B. Docker/WSL) über IPv6 lauscht –
 * Docker scheitert dann mit „address already in use“ (gesehen am 01.12.2026).
 */
async function portIsFree(port: number): Promise<boolean> {
  for (const host of ["127.0.0.1", "0.0.0.0", "::1", "::"]) {
    if ((await tryListen(port, host)) === "busy") return false;
  }
  return true;
}

async function freePort(start: number): Promise<number> {
  for (let port = start; port < start + 20; port++) {
    if (await portIsFree(port)) return port;
  }
  fail(`Kein freier Port ab ${start} gefunden.`);
}

/** Läuft der Docker-Dienst dieses Projekts schon (dann „belegt“ er seinen Port selbst)? */
function serviceRunning(service: string): boolean {
  try {
    return (
      execSync(`docker compose ps --status running -q ${service}`, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim() !== ""
    );
  } catch {
    return false;
  }
}

/** Port aus der .env behalten, wenn er frei ist oder der eigene Dienst ihn nutzt – sonst einen freien suchen. */
async function choosePort(
  saved: string | undefined,
  start: number,
  service: string,
): Promise<string> {
  const port = Number(saved);
  if (port > 0 && (serviceRunning(service) || (await portIsFree(port)))) {
    return String(port);
  }
  return String(await freePort(start));
}

/** Werte einer .env-Datei (ohne Kommentare); Reihenfolge bleibt erhalten. */
function parseEnv(text: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) values.set(match[1]!, match[2]!);
  }
  return values;
}

const missing = (value: string | undefined) =>
  !value || value.includes("change-me");

async function main() {
  // ── 1. Voraussetzungen ────────────────────────────────────────────────
  step("Voraussetzungen prüfen");
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  if (nodeMajor < 24) {
    fail(
      `Node ${process.versions.node} ist zu alt – nötig ist Node 24 oder neuer (https://nodejs.org).`,
    );
  }
  try {
    execSync("docker info", { stdio: "ignore" });
  } catch {
    fail(
      "Docker läuft nicht. Docker Desktop installieren (https://www.docker.com/products/docker-desktop/), starten, warten bis es bereit ist – dann diesen Befehl noch einmal ausführen.",
    );
  }
  console.log(`  Node ${process.versions.node}, Docker läuft.`);

  // ── 2. .env ───────────────────────────────────────────────────────────
  step(".env einrichten");
  const isNew = !existsSync(".env");
  const template = readFileSync(".env.example", "utf8");
  const current = parseEnv(isNew ? "" : readFileSync(".env", "utf8"));
  const value = (key: string) =>
    current.get(key) ?? parseEnv(template).get(key) ?? "";

  const set = new Map<string, string>();
  const keep = (key: string, fallback: () => string) =>
    set.set(key, missing(current.get(key)) ? fallback() : current.get(key)!);

  keep("POSTGRES_USER", () => value("POSTGRES_USER") || "dar_al_ilm");
  keep("POSTGRES_DB", () => value("POSTGRES_DB") || "dar_al_ilm");
  // Hat Postgres schon mit „change-me“ angefangen, muss das Passwort bleiben
  // (Postgres merkt sich das Passwort beim ersten Start) – lokal unkritisch.
  set.set("POSTGRES_PASSWORD", current.get("POSTGRES_PASSWORD") || hex(16));
  set.set(
    "POSTGRES_PORT",
    await choosePort(current.get("POSTGRES_PORT"), 5432, "postgres"),
  );
  set.set("S3_PORT", await choosePort(current.get("S3_PORT"), 3900, "garage"));
  set.set(
    "DATABASE_URL",
    `postgres://${set.get("POSTGRES_USER")}:${set.get("POSTGRES_PASSWORD")}@localhost:${set.get("POSTGRES_PORT")}/${set.get("POSTGRES_DB")}`,
  );
  set.set("S3_ENDPOINT", `http://localhost:${set.get("S3_PORT")}`);
  keep("BETTER_AUTH_SECRET", () => hex(32));
  keep("GARAGE_RPC_SECRET", () => hex(32));
  // Garage verlangt genau dieses Format: „GK“ + 32 Hex-Zeichen bzw. 64 Hex.
  set.set(
    "S3_ACCESS_KEY_ID",
    /^GK[0-9a-f]{24,}$/.test(current.get("S3_ACCESS_KEY_ID") ?? "")
      ? current.get("S3_ACCESS_KEY_ID")!
      : `GK${hex(16)}`,
  );
  set.set(
    "S3_SECRET_ACCESS_KEY",
    /^[0-9a-f]{64}$/.test(current.get("S3_SECRET_ACCESS_KEY") ?? "")
      ? current.get("S3_SECRET_ACCESS_KEY")!
      : hex(32),
  );

  // Vorlage Zeile für Zeile übernehmen (Kommentare bleiben), Werte ersetzen;
  // eigene Zusatz-Variablen der alten .env hinten anhängen.
  const written = new Set<string>();
  const lines = template.split(/\r?\n/).map((line) => {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (!match) return line;
    const key = match[1]!;
    written.add(key);
    return `${key}=${set.get(key) ?? current.get(key) ?? match[2]}`;
  });
  for (const [key, val] of current) {
    if (!written.has(key)) lines.push(`${key}=${val}`);
  }
  writeFileSync(".env", lines.join("\n"));
  console.log(
    `  ${isNew ? "Neu angelegt" : "Ergänzt"}: Postgres auf Port ${set.get("POSTGRES_PORT")}, Speicher auf Port ${set.get("S3_PORT")}.`,
  );

  // ── 3. Docker-Dienste ─────────────────────────────────────────────────
  step("Postgres und Garage starten (Docker)");
  run(
    "docker compose up -d --wait",
    "Startet Garage nicht („unhealthy“), stammen die Docker-Daten meist von einem früheren Versuch mit anderen Schlüsseln. Dann einmal `docker compose down -v` (LÖSCHT nur die lokalen Docker-Daten dieses Projekts) und diesen Befehl erneut ausführen.",
  );

  // ── 4. Datenbank und Inhalte ──────────────────────────────────────────
  step("Datenbank-Tabellen anlegen");
  run("pnpm db:migrate");
  step("Speicher-Bucket einrichten");
  run("pnpm storage:setup");
  step("Startdaten (Bereiche, Level, Lektionen, Übungen)");
  run("pnpm db:seed");
  step("Testkonten (Admin, Lehrer, Student)");
  run("pnpm dev:accounts");
  step("Platzhalter-Töne für die Abspielknöpfe");
  run("pnpm dev:audio");

  console.log(`
✓ Fertig eingerichtet.

  Starten:   pnpm dev
  Öffnen:    http://localhost:3000
  Anmelden:  Testkonten (Admin, Lehrer, Student) stehen in scripts/dev-accounts.ts
`);
}

main().catch((error: unknown) =>
  fail(error instanceof Error ? error.message : String(error)),
);
