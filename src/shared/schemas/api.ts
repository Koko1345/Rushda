import { z } from "zod";

// Einheitliches Fehlerformat aller /api/v1-Endpunkte, z. B.
// { "error": { "code": "FORBIDDEN", "message": "Keine Berechtigung." } }
export const apiErrorCodes = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "VALIDATION_FAILED",
  "NOT_FOUND",
  "CONFLICT",
  "INTERNAL",
] as const;

// Fehlermeldungen je Eingabefeld, z. B. { "email": ["Ungültige E-Mail-Adresse."] }
export const fieldErrorsSchema = z.record(z.string(), z.array(z.string()));

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(apiErrorCodes),
    message: z.string(),
    fieldErrors: fieldErrorsSchema.optional(),
  }),
});

export type FieldErrors = z.infer<typeof fieldErrorsSchema>;

export type ApiErrorCode = (typeof apiErrorCodes)[number];
export type ApiError = z.infer<typeof apiErrorSchema>;
