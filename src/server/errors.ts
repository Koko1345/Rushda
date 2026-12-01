import "server-only";
import { z } from "zod";
import type { ApiErrorCode, FieldErrors } from "@/shared/schemas/api";

// Fehler, die Services werfen. Sie wissen nichts über HTTP oder Next.js –
// erst die API-Route bzw. Seite übersetzt sie in Statuscode oder Weiterleitung.
export class AppError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = "Bitte melde dich an.") {
    super("UNAUTHENTICATED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Dafür hast du keine Berechtigung.") {
    super("FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Nicht gefunden.") {
    super("NOT_FOUND", message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super("CONFLICT", message);
  }
}

export class ValidationError extends AppError {
  constructor(
    readonly fieldErrors: FieldErrors,
    message = "Bitte überprüfe deine Eingaben.",
  ) {
    super("VALIDATION_FAILED", message);
  }
}

/**
 * IDs aus URLs oder Formularen: Eine ungültige UUID gilt als "gibt es nicht"
 * (statt eines Datenbankfehlers "invalid input syntax for type uuid").
 */
export function requireId(id: unknown, notFoundMessage: string): string {
  const result = z.uuid().safeParse(id);
  if (!result.success) {
    throw new NotFoundError(notFoundMessage);
  }
  return result.data;
}

/** Prüft `input` mit einem zod-Schema; wirft bei Fehlern einen `ValidationError`. */
export function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown,
): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const { fieldErrors } = z.flattenError(result.error);
    throw new ValidationError(fieldErrors as FieldErrors);
  }
  return result.data;
}

/**
 * Macht aus dem Pfad eines zod-Fehlers eine lesbare Stelle, z. B.
 * ["questions", 2, "options", 0] → „Frage 3, Antwort 1“.
 * `listKeys`: Listen, deren Fehler ohne Index sich selbst erklären
 * („Mindestens zwei Antworten.“) – sie erscheinen dann nicht im Ort.
 */
export function describePath(
  path: readonly PropertyKey[],
  labels: Record<string, string>,
  listKeys: ReadonlySet<string>,
): string {
  const parts: string[] = [];
  for (const [index, key] of path.entries()) {
    if (typeof key === "number") {
      continue;
    }
    const label = labels[String(key)] ?? String(key);
    const next = path[index + 1];
    if (typeof next === "number") {
      parts.push(`${label} ${next + 1}`);
    } else if (!listKeys.has(String(key))) {
      parts.push(label);
    }
  }
  return parts.join(", ");
}

/**
 * Wie `parseInput`, aber Fehler tief in Listen bekommen ihre Stelle vorangestellt
 * und landen gesammelt unter `restKey` – nur `topLevelKeys` (z. B. „title“)
 * behalten ein eigenes Feld.
 */
export function parseInputWithPaths<T extends z.ZodType>(
  schema: T,
  input: unknown,
  options: {
    labels: Record<string, string>;
    listKeys: ReadonlySet<string>;
    topLevelKeys: string[];
    restKey: string;
    /** `restKey` ist nur eine Hülle (z. B. "data") und gehört nicht in den Ort. */
    stripRestKey?: boolean;
  },
): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const [head, ...rest] = issue.path;
    const isTop = options.topLevelKeys.includes(String(head));
    const key = isTop ? String(head) : options.restKey;
    const path =
      options.stripRestKey && String(head) === options.restKey
        ? rest
        : issue.path;
    const where = isTop
      ? ""
      : describePath(path, options.labels, options.listKeys);
    (fieldErrors[key] ??= []).push(
      where ? `${where}: ${issue.message}` : issue.message,
    );
  }
  throw new ValidationError(fieldErrors);
}
