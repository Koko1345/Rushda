import type { FieldErrors } from "@/shared/schemas/api";

// Rückgabewert einer Server Action an ein Formular (für `useActionState`).
export type FormState = {
  // Fehlermeldung oberhalb des Formulars.
  message?: string;
  // Erfolgsmeldung, z. B. "Gespeichert."
  success?: string;
  fieldErrors?: FieldErrors;
  // Eingegebene Werte, damit das Formular nach einem Fehler nicht leer ist
  // (Passwörter werden absichtlich nie zurückgegeben).
  values?: Record<string, string>;
};

export const initialFormState: FormState = {};
