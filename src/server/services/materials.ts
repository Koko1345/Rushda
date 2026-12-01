import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq, max } from "drizzle-orm";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { PG_UNIQUE_VIOLATION, pgErrorCode } from "@/server/db/errors";
import { materials } from "@/server/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  parseInput,
  requireId,
  ValidationError,
} from "@/server/errors";
import { requireLessonEditor } from "@/server/services/lessons";
import { deleteObject, objectKey, presignUpload } from "@/server/storage";
import { acceptUploadedObject, uploadRejected } from "@/server/uploads/accept";
import { createTicket, verifyTicket } from "@/server/uploads/ticket";
import {
  materialTitleSchema,
  reorderSchema,
  requestUploadSchema,
} from "@/shared/schemas/content";
import {
  type AllowedMimeType,
  checkDeclaredFile,
  type MaterialType,
  materialTypeOf,
  uploadRules,
} from "@/shared/upload-config";

// Dateien hochladen, anzeigen, sortieren, umbenennen, löschen – Ablauf und Regeln
// aus CLAUDE.md ("Regeln für Datei-Uploads"). Bearbeiten dürfen ADMIN und die dem
// Kurs zugewiesenen Lehrer (auch löschen – so freigegeben).

/** Wie lange die signierte Upload-URL gültig ist (der Upload muss beginnen). */
const uploadUrlSeconds = 15 * 60;
/** Wie lange das Ticket gültig ist (Zeit für den ganzen Upload, auch 2 GB). */
const ticketMilliseconds = 6 * 60 * 60 * 1000;

const materialNotFound = "Diese Datei gibt es nicht.";

// ── 1. Upload anfordern ──────────────────────────────────────────────────

export type UploadRequest = {
  uploadUrl: string;
  ticket: string;
  /** Genau diesen Content-Type muss der Browser beim PUT schicken. */
  contentType: AllowedMimeType;
};

/**
 * Schritt 1: Rechte prüfen, Typ und Größe prüfen, dann eine kurzlebige
 * presigned PUT-URL und ein signiertes Ticket ausgeben.
 */
export async function requestUpload(
  actor: CurrentUser | null,
  input: unknown,
): Promise<UploadRequest> {
  const user = requireUser(actor);
  const data = parseInput(requestUploadSchema, input);
  await requireLessonEditor(user, data.lessonId);

  const checked = checkDeclaredFile({
    mimeType: data.mimeType,
    size: data.size,
  });
  if (!checked.ok) {
    throw new ValidationError({ file: [checked.message] }, checked.message);
  }

  // Zufällige ID als Speicherschlüssel – nie der Originalname (CLAUDE.md).
  const objectId = randomUUID();
  const uploadUrl = await presignUpload(
    objectKey("pending", objectId),
    { contentType: checked.mimeType, size: data.size },
    uploadUrlSeconds,
  );
  const ticket = createTicket({
    objectId,
    target: { kind: "material", lessonId: data.lessonId },
    userId: user.id,
    mimeType: checked.mimeType,
    size: data.size,
    filename: data.filename,
    expiresAt: Date.now() + ticketMilliseconds,
  });
  return { uploadUrl, ticket, contentType: checked.mimeType };
}

// ── 2. Upload abschließen ────────────────────────────────────────────────

const rejected = uploadRejected;

/**
 * Schritt 2 (nachdem der Browser hochgeladen hat): Ticket prüfen, Rechte erneut
 * prüfen, Objekt prüfen (Größe, echter Dateityp anhand der ersten Bytes) – erst
 * dann den `materials`-Eintrag anlegen. Ungültige Objekte werden gelöscht.
 */
export async function completeUpload(
  actor: CurrentUser | null,
  token: unknown,
): Promise<{ id: string }> {
  const user = requireUser(actor);
  const ticket = typeof token === "string" ? verifyTicket(token) : null;
  if (!ticket) {
    throw rejected(
      "Der Upload ist abgelaufen oder ungültig. Bitte versuche es erneut.",
    );
  }
  if (ticket.userId !== user.id) {
    throw new ForbiddenError();
  }
  if (ticket.target.kind !== "material") {
    throw rejected("Dieser Upload gehört nicht zu einer Lektion.");
  }
  const { lessonId } = ticket.target;
  // Rechte können sich seit Schritt 1 geändert haben (z. B. Lehrer entfernt).
  await requireLessonEditor(user, lessonId);

  const type = materialTypeOf(ticket.mimeType);
  const { finalKey, size } = await acceptUploadedObject(
    ticket,
    "materials",
    uploadRules[type].maxBytes,
  );

  try {
    const [last] = await db
      .select({ value: max(materials.sortOrder) })
      .from(materials)
      .where(eq(materials.lessonId, lessonId));
    const [created] = await db
      .insert(materials)
      .values({
        lessonId,
        type,
        title: ticket.filename,
        storageKey: finalKey,
        originalFilename: ticket.filename,
        mimeType: ticket.mimeType,
        sizeBytes: size,
        uploadedById: user.id,
        sortOrder: (last?.value ?? -1) + 1,
      })
      .returning({ id: materials.id });
    return created!;
  } catch (error) {
    if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
      // Derselbe Upload wurde gleichzeitig schon abgeschlossen (Doppelklick) –
      // die Datei gehört jetzt zu DIESEM Eintrag und darf nicht gelöscht werden.
      throw new ConflictError("Diese Datei wurde bereits gespeichert.");
    }
    // Ohne Datenbank-Eintrag wäre die Datei verwaist → wieder löschen.
    await deleteObject(finalKey).catch(() => {});
    throw error;
  }
}

// ── Verwalten ────────────────────────────────────────────────────────────

export type EditorMaterial = {
  id: string;
  type: MaterialType;
  title: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
};

const materialColumns = {
  id: materials.id,
  type: materials.type,
  title: materials.title,
  originalFilename: materials.originalFilename,
  mimeType: materials.mimeType,
  sizeBytes: materials.sizeBytes,
};

export async function listMaterialsForEditor(
  actor: CurrentUser | null,
  lessonId: string,
): Promise<EditorMaterial[]> {
  await requireLessonEditor(actor, lessonId);
  return db
    .select(materialColumns)
    .from(materials)
    .where(eq(materials.lessonId, lessonId))
    .orderBy(asc(materials.sortOrder), asc(materials.createdAt));
}

/** Lädt eine Datei und prüft, ob `actor` ihre Lektion bearbeiten darf. */
async function requireMaterialEditor(
  actor: CurrentUser | null,
  materialId: string,
) {
  requireUser(actor);
  requireId(materialId, materialNotFound);
  const [material] = await db
    .select({
      id: materials.id,
      lessonId: materials.lessonId,
      storageKey: materials.storageKey,
    })
    .from(materials)
    .where(eq(materials.id, materialId));
  if (!material) {
    throw new NotFoundError(materialNotFound);
  }
  try {
    await requireLessonEditor(actor, material.lessonId);
  } catch (error) {
    throw error instanceof NotFoundError
      ? new NotFoundError(materialNotFound)
      : error;
  }
  return material;
}

export async function renameMaterial(
  actor: CurrentUser | null,
  materialId: string,
  title: unknown,
) {
  await requireMaterialEditor(actor, materialId);
  const value = parseInput(materialTitleSchema, title);
  await db
    .update(materials)
    .set({ title: value })
    .where(eq(materials.id, materialId));
}

export async function reorderMaterials(
  actor: CurrentUser | null,
  lessonId: string,
  orderedIds: unknown,
) {
  await requireLessonEditor(actor, lessonId);
  const ids = parseInput(reorderSchema, orderedIds);
  const existing = await db
    .select({ id: materials.id })
    .from(materials)
    .where(eq(materials.lessonId, lessonId));
  const known = new Set(existing.map((row) => row.id));
  if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
    throw new ConflictError(
      "Die Liste hat sich inzwischen geändert. Bitte lade die Seite neu.",
    );
  }
  await db.transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx
        .update(materials)
        .set({ sortOrder: index })
        .where(and(eq(materials.id, id), eq(materials.lessonId, lessonId)));
    }
  });
}

/** Löscht den Eintrag UND die Datei im Speicher (Roadmap Phase 3). */
export async function deleteMaterial(
  actor: CurrentUser | null,
  materialId: string,
) {
  const material = await requireMaterialEditor(actor, materialId);
  await db.delete(materials).where(eq(materials.id, materialId));
  try {
    await deleteObject(material.storageKey);
  } catch (error) {
    // Der Eintrag ist weg; die Datei ist ohne signierte URL nicht erreichbar.
    // Für eine spätere Aufräum-Aufgabe protokollieren.
    console.error(
      `Datei ${material.storageKey} konnte nicht gelöscht werden`,
      error,
    );
  }
  return { lessonId: material.lessonId };
}
