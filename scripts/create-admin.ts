// Legt den ersten (oder einen weiteren) ADMIN an – siehe CLAUDE.md.
// Aufruf im Projektordner:  pnpm admin:create
//
// Fragt Name, E-Mail und Passwort ab. Das Passwort wird beim Tippen nicht angezeigt
// und nirgends gespeichert außer als Hash in der Datenbank.
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline";
import {
  createAdmin,
  createAdminInputSchema,
  findUserByEmail,
  promoteToAdmin,
} from "@/server/services/admin-setup";

const rl = createInterface({
  input: stdin,
  output: stdout,
  terminal: stdin.isTTY,
});
// Der Iterator puffert eingegebene Zeilen. So geht nichts verloren, während das
// Skript z. B. auf die Datenbank wartet (wichtig, wenn Eingaben umgeleitet werden).
const lines = rl[Symbol.asyncIterator]();

async function readLine(): Promise<string> {
  const { value, done } = await lines.next();
  if (done) {
    throw new Error("Eingabe vorzeitig beendet.");
  }
  return value;
}

async function ask(question: string): Promise<string> {
  stdout.write(question);
  return (await readLine()).trim();
}

// Passwort-Eingabe ohne Echo: Die Ausgabe der getippten Zeichen wird unterdrückt.
async function askHidden(question: string): Promise<string> {
  stdout.write(question);
  const output = rl as unknown as { _writeToOutput: (s: string) => void };
  const original = output._writeToOutput.bind(rl);
  output._writeToOutput = () => {};
  try {
    return await readLine();
  } finally {
    output._writeToOutput = original;
    stdout.write("\n");
  }
}

async function main() {
  console.log("Neuen ADMIN anlegen\n");

  const email = await ask("E-Mail: ");
  const existing = await findUserByEmail(email);

  if (existing) {
    if (existing.role === "ADMIN") {
      console.log(`${existing.email} ist bereits ADMIN. Nichts zu tun.`);
      return;
    }
    const answer = await ask(
      `${existing.email} existiert bereits (Rolle ${existing.role}). Zum ADMIN machen? (j/n) `,
    );
    if (answer.toLowerCase() !== "j") {
      console.log("Abgebrochen.");
      return;
    }
    const updated = await promoteToAdmin(existing.id);
    console.log(`✓ ${updated.email} ist jetzt ADMIN.`);
    return;
  }

  const name = await ask("Name: ");
  const password = await askHidden("Passwort (mind. 12 Zeichen): ");
  const repeat = await askHidden("Passwort wiederholen: ");
  if (password !== repeat) {
    throw new Error("Die Passwörter stimmen nicht überein.");
  }

  const parsed = createAdminInputSchema.safeParse({ name, email, password });
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((i) => i.message).join("\n"));
  }

  const admin = await createAdmin(parsed.data);
  console.log(`✓ ADMIN ${admin.email} angelegt.`);
}

// process.exit beendet auch die offene Datenbankverbindung.
main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(
      `✗ ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  });
