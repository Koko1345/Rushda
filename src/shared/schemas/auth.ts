import { z } from "zod";

// Gleiche Grenze wie in der Better-Auth-Konfiguration (src/server/auth).
export const passwordMinLength = 8;
export const passwordMaxLength = 128;

// Erst bereinigen, dann prüfen (z.email() allein würde Leerzeichen ablehnen).
const emailSchema = z
  .string("Bitte gib deine E-Mail-Adresse ein.")
  .trim()
  .toLowerCase()
  .pipe(z.email("Bitte gib eine gültige E-Mail-Adresse ein."));

// Regeln für ein neues Passwort (Registrierung und "Passwort ändern").
const newPasswordSchema = z
  .string("Bitte gib ein Passwort ein.")
  .min(
    passwordMinLength,
    `Das Passwort muss mindestens ${passwordMinLength} Zeichen lang sein.`,
  )
  .max(
    passwordMaxLength,
    `Das Passwort darf höchstens ${passwordMaxLength} Zeichen lang sein.`,
  );

export const signUpSchema = z
  .object({
    name: z
      .string("Bitte gib deinen Namen ein.")
      .trim()
      .min(1, "Bitte gib deinen Namen ein.")
      .max(100, "Der Name darf höchstens 100 Zeichen lang sein."),
    email: emailSchema,
    password: newPasswordSchema,
    passwordConfirm: z.string("Bitte wiederhole das Passwort."),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: "Die Passwörter stimmen nicht überein.",
    path: ["passwordConfirm"],
  });

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string("Bitte gib dein Passwort ein.")
    .min(1, "Bitte gib dein Passwort ein."),
});

// Profil → Sicherheit. Danach werden alle ANDEREN Sitzungen abgemeldet.
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string("Bitte gib dein aktuelles Passwort ein.")
      .min(1, "Bitte gib dein aktuelles Passwort ein."),
    newPassword: newPasswordSchema,
    newPasswordConfirm: z.string("Bitte wiederhole das neue Passwort."),
  })
  .refine((data) => data.newPassword === data.newPasswordConfirm, {
    message: "Die Passwörter stimmen nicht überein.",
    path: ["newPasswordConfirm"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "Das neue Passwort muss sich vom alten unterscheiden.",
    path: ["newPassword"],
  });

// Konto löschen: zur Sicherheit noch einmal das Passwort.
export const deleteAccountSchema = z.object({
  password: z
    .string("Bitte gib dein Passwort ein.")
    .min(1, "Bitte gib dein Passwort ein."),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
