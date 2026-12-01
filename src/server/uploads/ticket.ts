import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "@/server/env";
import type { AllowedMimeType } from "@/shared/upload-config";

// Signiertes "Upload-Ticket": Beim Anfordern der Upload-URL gibt der Server dem
// Browser alle Angaben (Ziel, Nutzer, Typ, Größe, Speicherschlüssel) signiert
// mit. Beim Abschluss prüft er die Signatur – der Browser kann so nicht
// nachträglich behaupten, er habe etwas anderes für ein anderes Ziel hochgeladen.
// Aufbau wie ein JWT, nur einfacher: base64url(JSON) + "." + base64url(HMAC-SHA256).

// Wofür hochgeladen wird: eine Datei einer Lektion oder eine Aussprache-Aufnahme.
// Das Ziel ist Teil der Signatur – ein Ticket für das eine gilt nie für das andere.
export type UploadTarget =
  | { kind: "material"; lessonId: string }
  | { kind: "pronunciation"; text: string }
  | { kind: "post"; postId: string }
  | { kind: "comment"; commentId: string };

export type UploadTicket = {
  objectId: string;
  target: UploadTarget;
  userId: string;
  mimeType: AllowedMimeType;
  size: number;
  filename: string;
  /** Ablaufzeit in Millisekunden seit 1970. */
  expiresAt: number;
};

const ticketSchema = z.object({
  objectId: z.uuid(),
  target: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("material"), lessonId: z.uuid() }),
    z.object({ kind: z.literal("pronunciation"), text: z.string().min(1) }),
    z.object({ kind: z.literal("post"), postId: z.uuid() }),
    z.object({ kind: z.literal("comment"), commentId: z.uuid() }),
  ]),
  userId: z.string().min(1),
  mimeType: z.string(),
  size: z.number().int().positive(),
  filename: z.string().min(1),
  expiresAt: z.number().int(),
});

// Eigener Schlüssel, abgeleitet aus BETTER_AUTH_SECRET – so ist ein Ticket nie
// gleichzeitig eine gültige Signatur für etwas anderes.
function key() {
  return createHash("sha256")
    .update(`upload-ticket:${env.BETTER_AUTH_SECRET}`)
    .digest();
}

function sign(payload: string) {
  return createHmac("sha256", key()).update(payload).digest("base64url");
}

export function createTicket(ticket: UploadTicket): string {
  const payload = Buffer.from(JSON.stringify(ticket)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Prüft Signatur und Ablaufzeit. Gibt `null` zurück, wenn etwas nicht stimmt. */
export function verifyTicket(
  token: string,
  now: number = Date.now(),
): UploadTicket | null {
  const [payload, signature, ...rest] = token.split(".");
  if (!payload || !signature || rest.length > 0) {
    return null;
  }
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  // Zeitkonstanter Vergleich: verrät über die Laufzeit nicht, wie viele Zeichen stimmen.
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }
  let data: unknown;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const parsed = ticketSchema.safeParse(data);
  if (!parsed.success || parsed.data.expiresAt < now) {
    return null;
  }
  return parsed.data as UploadTicket;
}
