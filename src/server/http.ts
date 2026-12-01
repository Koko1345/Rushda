import "server-only";
import { AppError, ValidationError } from "@/server/errors";
import type { ApiError, ApiErrorCode } from "@/shared/schemas/api";

const statusByCode: Record<ApiErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  VALIDATION_FAILED: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL: 500,
};

/** Übersetzt einen Fehler aus einem Service in eine JSON-Antwort für /api/v1. */
export function toErrorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const body: ApiError = {
      error: {
        code: error.code,
        message: error.message,
        ...(error instanceof ValidationError && {
          fieldErrors: error.fieldErrors,
        }),
      },
    };
    return Response.json(body, { status: statusByCode[error.code] });
  }
  // Unerwartete Fehler: ins Server-Log, aber keine Details nach außen.
  console.error(error);
  const body: ApiError = {
    error: { code: "INTERNAL", message: "Interner Fehler." },
  };
  return Response.json(body, { status: 500 });
}
