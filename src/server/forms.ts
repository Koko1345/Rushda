import "server-only";
import { AppError, ValidationError } from "@/server/errors";
import type { FormState } from "@/shared/form-state";

/** Übersetzt einen Fehler aus einem Service in den Zustand eines Formulars. */
export function toFormState(
  error: unknown,
  values: FormState["values"] = {},
): FormState {
  if (error instanceof ValidationError) {
    return { message: error.message, fieldErrors: error.fieldErrors, values };
  }
  if (error instanceof AppError) {
    return { message: error.message, values };
  }
  // Unerwartete Fehler: ins Server-Log, aber keine Details in die Oberfläche.
  console.error(error);
  return {
    message: "Etwas ist schiefgelaufen. Bitte versuche es erneut.",
    values,
  };
}
