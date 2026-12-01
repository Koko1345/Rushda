import "server-only";
import { ValidationError } from "@/server/errors";
import {
  copyObject,
  deleteObject,
  headObject,
  objectKey,
  readObjectStart,
} from "@/server/storage";
import {
  matchesDeclaredType,
  signatureBytes,
} from "@/server/uploads/file-signature";
import type { UploadTicket } from "@/server/uploads/ticket";

// Gemeinsamer Teil von "Upload abschließen" (CLAUDE.md, Upload-Ablauf Schritt 3):
// Das hochgeladene Objekt unter "pending/" prüfen – Größe und echter Dateityp
// anhand der ersten Bytes – und erst dann an seinen endgültigen Platz kopieren.
// Gilt für Lektionsdateien UND Aussprache-Aufnahmen.

export const uploadRejected = (message: string) =>
  new ValidationError({ file: [message] }, message);

/**
 * Prüft das Objekt eines (bereits verifizierten) Tickets und verschiebt es nach
 * `area/`. Bei jedem Fehler wird das Objekt unter "pending/" gelöscht.
 */
export async function acceptUploadedObject(
  ticket: UploadTicket,
  area: "materials" | "pronunciations" | "posts",
  maxBytes: number,
): Promise<{ finalKey: string; size: number }> {
  const pendingKey = objectKey("pending", ticket.objectId);
  const head = await headObject(pendingKey);
  if (!head) {
    throw uploadRejected(
      "Die Datei ist nicht angekommen. Bitte versuche es erneut.",
    );
  }
  try {
    if (head.size !== ticket.size || head.size > maxBytes) {
      throw uploadRejected(
        "Die Dateigröße stimmt nicht. Die Datei wurde abgelehnt.",
      );
    }
    const start = await readObjectStart(pendingKey, signatureBytes);
    if (!matchesDeclaredType(ticket.mimeType, start)) {
      throw uploadRejected(
        "Der Inhalt der Datei passt nicht zum Dateityp (z. B. ein umbenanntes Programm). Die Datei wurde abgelehnt.",
      );
    }
    const finalKey = objectKey(area, ticket.objectId);
    await copyObject(pendingKey, finalKey);
    await deleteObject(pendingKey);
    return { finalKey, size: head.size };
  } catch (error) {
    // Ungültige Objekte werden gelöscht (CLAUDE.md).
    await deleteObject(pendingKey).catch(() => {});
    throw error;
  }
}
