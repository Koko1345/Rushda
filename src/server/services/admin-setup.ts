import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { users } from "@/server/db/schema";

// Nur für den CLI-Befehl `pnpm admin:create`, nie über die Website erreichbar.
// Wer das Skript ausführen kann, hat ohnehin Zugriff auf Server und Datenbank –
// deshalb gibt es hier keinen "actor" und keine Rollenprüfung.

export const createAdminInputSchema = z.object({
  name: z.string().trim().min(1, "Name darf nicht leer sein."),
  // Erst bereinigen, dann prüfen (z.email() allein würde Leerzeichen ablehnen).
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Ungültige E-Mail-Adresse.")),
  // Für Admins strenger als für normale Konten.
  password: z
    .string()
    .min(12, "Passwort muss mindestens 12 Zeichen lang sein.")
    .max(128, "Passwort darf höchstens 128 Zeichen lang sein."),
});

export type CreateAdminInput = z.infer<typeof createAdminInputSchema>;

export async function findUserByEmail(email: string) {
  const [user] = await db
    .select({ id: users.id, email: users.email, role: users.role })
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()));
  return user ?? null;
}

/** Legt ein neues Konto an und macht es zum ADMIN. */
export async function createAdmin(input: CreateAdminInput) {
  const data = createAdminInputSchema.parse(input);
  // Registrierung über Better Auth, damit das Passwort genauso gehasht wird
  // wie bei jeder anderen Registrierung. Die Rolle ist danach zunächst STUDENT.
  const { user } = await auth.api.signUpEmail({
    body: { name: data.name, email: data.email, password: data.password },
  });
  return promoteToAdmin(user.id);
}

/** Macht ein bestehendes Konto zum ADMIN. */
export async function promoteToAdmin(userId: string) {
  const [updated] = await db
    .update(users)
    .set({ role: "ADMIN" })
    .where(eq(users.id, userId))
    .returning({ id: users.id, email: users.email, role: users.role });
  if (!updated) {
    throw new Error(`Nutzer ${userId} nicht gefunden.`);
  }
  return updated;
}
