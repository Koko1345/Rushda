import "server-only";
import { randomUUID } from "node:crypto";
import { asc, eq, inArray } from "drizzle-orm";
import { type CurrentUser, requireRole } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { PG_UNIQUE_VIOLATION, pgErrorCode } from "@/server/db/errors";
import { exercises, lessons, pronunciations } from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  parseInput,
  requireId,
  ValidationError,
} from "@/server/errors";
import { getAssignedCourseIds } from "@/server/services/catalog";
import { toViewerExercises } from "@/server/services/exercise-content";
import { downloadUrlSeconds } from "@/server/services/material-urls";
import type { UploadRequest } from "@/server/services/materials";
import {
  deleteObject,
  objectKey,
  presignDownload,
  presignUpload,
} from "@/server/storage";
import { acceptUploadedObject, uploadRejected } from "@/server/uploads/accept";
import { createTicket, verifyTicket } from "@/server/uploads/ticket";
import { exerciseAudioEntries } from "@/shared/exercise-logic";
import {
  alphabetPronunciationEntries,
  pronunciationKey,
} from "@/shared/harakat";
import {
  placeholderMarker,
  requestPronunciationUploadSchema,
} from "@/shared/schemas/pronunciations";
import {
  checkPronunciationFile,
  pronunciationRule,
} from "@/shared/upload-config";

// Aussprache-Bibliothek: eine Aufnahme je arabischem Text. Sie gehört zu keinem
// Kurs – deshalb pflegt sie nur der ADMIN (so freigegeben). Lehrer sehen die
// Liste und was fehlt. Hochladen läuft wie
// bei Lektionsdateien (CLAUDE.md, Upload-Ablauf): presigned URL → Prüfung der
// ersten Bytes → erst dann der Datenbank-Eintrag.

const uploadUrlSeconds = 15 * 60;
const ticketMilliseconds = 60 * 60 * 1000;
const notFound = "Diese Aufnahme gibt es nicht.";

/** Schritt 1: Rechte, Text, Typ und Größe prüfen → presigned URL + Ticket. */
export async function requestPronunciationUpload(
  actor: CurrentUser | null,
  input: unknown,
): Promise<UploadRequest> {
  const user = requireRole(actor, ["ADMIN"]);
  const data = parseInput(requestPronunciationUploadSchema, input);
  const checked = checkPronunciationFile(data);
  if (!checked.ok) {
    throw new ValidationError({ file: [checked.message] }, checked.message);
  }

  const objectId = randomUUID();
  const uploadUrl = await presignUpload(
    objectKey("pending", objectId),
    { contentType: checked.mimeType, size: data.size },
    uploadUrlSeconds,
  );
  const ticket = createTicket({
    objectId,
    target: { kind: "pronunciation", text: data.text },
    userId: user.id,
    mimeType: checked.mimeType,
    size: data.size,
    filename: "aussprache",
    expiresAt: Date.now() + ticketMilliseconds,
  });
  return { uploadUrl, ticket, contentType: checked.mimeType };
}

/**
 * Schritt 2: Ticket und Objekt prüfen, dann speichern. Gibt es für den Text
 * schon eine Aufnahme, wird sie ersetzt (und die alte Datei gelöscht).
 */
export async function completePronunciationUpload(
  actor: CurrentUser | null,
  token: unknown,
): Promise<{ id: string; replaced: boolean }> {
  const user = requireRole(actor, ["ADMIN"]);
  const ticket = typeof token === "string" ? verifyTicket(token) : null;
  if (!ticket) {
    throw uploadRejected(
      "Der Upload ist abgelaufen oder ungültig. Bitte versuche es erneut.",
    );
  }
  if (ticket.userId !== user.id) {
    throw new ForbiddenError();
  }
  if (ticket.target.kind !== "pronunciation") {
    throw uploadRejected("Dieser Upload ist keine Aussprache-Aufnahme.");
  }
  const { text } = ticket.target;
  const { finalKey, size } = await acceptUploadedObject(
    ticket,
    "pronunciations",
    pronunciationRule.maxBytes,
  );

  const values = {
    storageKey: finalKey,
    mimeType: ticket.mimeType,
    sizeBytes: size,
    uploadedById: user.id,
  };
  let result: { id: string; previousKey: string | null };
  try {
    result = await db.transaction(async (tx) => {
      // FOR UPDATE sperrt die Zeile, bis die Transaktion fertig ist – zwei
      // gleichzeitige Ersetzungen können sich so nicht gegenseitig überschreiben.
      const [existing] = await tx
        .select({
          id: pronunciations.id,
          storageKey: pronunciations.storageKey,
        })
        .from(pronunciations)
        .where(eq(pronunciations.text, text))
        .for("update");
      if (existing) {
        await tx
          .update(pronunciations)
          .set(values)
          .where(eq(pronunciations.id, existing.id));
        return { id: existing.id, previousKey: existing.storageKey };
      }
      const [created] = await tx
        .insert(pronunciations)
        .values({ text, ...values })
        .returning({ id: pronunciations.id });
      return { id: created!.id, previousKey: null };
    });
  } catch (error) {
    if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
      // Doppelklick: Dieselbe Datei wurde schon gespeichert → nicht löschen.
      const [same] = await db
        .select({ id: pronunciations.id })
        .from(pronunciations)
        .where(eq(pronunciations.storageKey, finalKey));
      if (!same) {
        await deleteObject(finalKey).catch(() => {});
      }
      throw new ConflictError(
        "Für diesen Text wurde gerade gleichzeitig eine Aufnahme gespeichert. Bitte lade die Seite neu.",
      );
    }
    await deleteObject(finalKey).catch(() => {});
    throw error;
  }

  if (result.previousKey) {
    await deleteObject(result.previousKey).catch((error: unknown) => {
      console.error(
        `Alte Aufnahme ${result.previousKey} konnte nicht gelöscht werden`,
        error,
      );
    });
  }
  return { id: result.id, replaced: result.previousKey !== null };
}

// ── Verwalten ────────────────────────────────────────────────────────────

export type LibraryPronunciation = {
  id: string;
  text: string;
  mimeType: string;
  sizeBytes: number;
  updatedAt: Date;
  url: string;
  /** Platzhalter-Ton aus `pnpm dev:audio` statt einer echten Aufnahme. */
  isPlaceholder: boolean;
};

/** Alle Aufnahmen – Lehrer dürfen sie ansehen und anhören, aber nicht ändern. */
export async function listPronunciations(
  actor: CurrentUser | null,
): Promise<LibraryPronunciation[]> {
  requireRole(actor, ["ADMIN", "TEACHER"]);
  const rows = await db
    .select({
      id: pronunciations.id,
      text: pronunciations.text,
      storageKey: pronunciations.storageKey,
      mimeType: pronunciations.mimeType,
      sizeBytes: pronunciations.sizeBytes,
      updatedAt: pronunciations.updatedAt,
    })
    .from(pronunciations)
    .orderBy(asc(pronunciations.text));
  return Promise.all(
    rows.map(async ({ storageKey, ...row }) => ({
      ...row,
      isPlaceholder: storageKey.includes(`/${placeholderMarker}`),
      url: await presignDownload(storageKey, {
        contentType: row.mimeType,
        filename: "aussprache",
        disposition: "inline",
        expiresInSeconds: downloadUrlSeconds,
      }),
    })),
  );
}

export async function deletePronunciation(
  actor: CurrentUser | null,
  id: string,
) {
  requireRole(actor, ["ADMIN"]);
  requireId(id, notFound);
  const [deleted] = await db
    .delete(pronunciations)
    .where(eq(pronunciations.id, id))
    .returning({ storageKey: pronunciations.storageKey });
  if (!deleted) {
    throw new NotFoundError(notFound);
  }
  await deleteObject(deleted.storageKey).catch((error: unknown) => {
    console.error(
      `Aufnahme ${deleted.storageKey} konnte nicht gelöscht werden`,
      error,
    );
  });
}

// ── Fehlende Aufnahmen ───────────────────────────────────────────────────

export type MissingPronunciation = {
  text: string;
  /** Wo der Text vorkommt, z. B. „Buchstaben-Übersicht“. */
  usedIn: string[];
  /** Umschriften aus Übungen/Übersicht – zum Zuordnen von Dateinamen. */
  transliterations: string[];
};

/** Ein Text, der eine Aufnahme braucht – mit oder ohne vorhandene Aufnahme. */
export type PronunciationTarget = MissingPronunciation & { recorded: boolean };

type Usage = { usedIn: string[]; transliterations: string[] };

/**
 * Alle Texte, für die eine Aufnahme gebraucht wird, wo sie vorkommen und wie
 * sie umschrieben werden. Lehrer sehen nur Übungen aus ihren Kursen (sonst
 * verrieten die Titel fremde Entwürfe).
 */
async function pronunciationUsage(
  actor: CurrentUser,
): Promise<Map<string, Usage>> {
  const usage = new Map<string, Usage>();
  const add = (raw: string, place: string, transliteration?: string) => {
    const text = pronunciationKey(raw);
    const entry = usage.get(text) ?? { usedIn: [], transliterations: [] };
    if (!entry.usedIn.includes(place)) {
      entry.usedIn.push(place);
    }
    const translit = transliteration?.trim();
    if (translit && !entry.transliterations.includes(translit)) {
      entry.transliterations.push(translit);
    }
    usage.set(text, entry);
  };
  for (const { text, transliteration } of alphabetPronunciationEntries()) {
    add(text, "Buchstaben-Übersicht", transliteration);
  }

  const assigned = await getAssignedCourseIds(actor);
  if (actor.role === "TEACHER" && assigned.size === 0) {
    return usage;
  }
  const rows = await db
    .select({
      id: exercises.id,
      title: exercises.title,
      type: exercises.type,
      data: exercises.data,
      lessonTitle: lessons.title,
    })
    .from(exercises)
    .innerJoin(lessons, eq(exercises.lessonId, lessons.id))
    .where(
      actor.role === "TEACHER"
        ? inArray(lessons.courseId, [...assigned])
        : undefined,
    )
    .orderBy(asc(lessons.title), asc(exercises.sortOrder));
  const lessonOf = new Map(rows.map((row) => [row.id, row.lessonTitle]));
  for (const exercise of toViewerExercises(rows)) {
    const place = `Übung „${exercise.title}“ (${lessonOf.get(exercise.id)})`;
    for (const { text, transliteration } of exerciseAudioEntries(exercise)) {
      add(text, place, transliteration);
    }
  }
  return usage;
}

async function recordedTexts(): Promise<Set<string>> {
  const existing = await db
    .select({ text: pronunciations.text })
    .from(pronunciations);
  return new Set(existing.map((row) => row.text));
}

/** Texte ohne Aufnahme – damit der Admin sieht, was noch fehlt. */
export async function listMissingPronunciations(
  actor: CurrentUser | null,
): Promise<MissingPronunciation[]> {
  const user = requireRole(actor, ["ADMIN", "TEACHER"]);
  const usage = await pronunciationUsage(user);
  const recorded = await recordedTexts();
  return [...usage.entries()]
    .filter(([text]) => !recorded.has(text))
    .map(([text, entry]) => ({ text, ...entry }));
}

/**
 * Alle gebrauchten Texte samt „hat schon eine Aufnahme“ – für das Hochladen
 * vieler Dateien auf einmal (nur ADMIN, der einzige, der hochladen darf).
 */
export async function listPronunciationTargets(
  actor: CurrentUser | null,
): Promise<PronunciationTarget[]> {
  const user = requireRole(actor, ["ADMIN"]);
  const usage = await pronunciationUsage(user);
  const recorded = await recordedTexts();
  return [...usage.entries()].map(([text, entry]) => ({
    text,
    ...entry,
    recorded: recorded.has(text),
  }));
}
