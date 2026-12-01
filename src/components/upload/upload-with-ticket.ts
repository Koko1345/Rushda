import type { RequestUploadResult } from "@/app/actions/materials";
import type { FormState } from "@/shared/form-state";
import type { DeclaredFileCheck } from "@/shared/upload-config";
import { putWithProgress } from "./put-with-progress";

export type UploadStatus =
  | { kind: "idle" }
  | { kind: "busy"; text: string; progress?: number }
  | { kind: "error"; text: string }
  | { kind: "done"; text: string };

/**
 * Der gemeinsame Upload-Ablauf im Browser (CLAUDE.md): vorab prüfen →
 * presigned URL anfordern → direkt in den Speicher laden → Abschluss melden
 * (der Server prüft die echten Bytes). Gibt `true` bei Erfolg zurück.
 */
export async function uploadWithTicket(
  file: File,
  check: (file: { mimeType: string; size: number }) => DeclaredFileCheck,
  request: (file: {
    mimeType: string;
    size: number;
  }) => Promise<RequestUploadResult>,
  complete: (ticket: string) => Promise<FormState>,
  onStatus: (status: UploadStatus) => void,
): Promise<boolean> {
  const checked = check({ mimeType: file.type, size: file.size });
  if (!checked.ok) {
    onStatus({ kind: "error", text: checked.message });
    return false;
  }
  try {
    onStatus({ kind: "busy", text: "wird vorbereitet" });
    const requested = await request({ mimeType: file.type, size: file.size });
    if (!requested.ok) {
      onStatus({ kind: "error", text: requested.message });
      return false;
    }
    await putWithProgress(
      requested.uploadUrl,
      file,
      requested.contentType,
      (progress) => onStatus({ kind: "busy", text: "lädt hoch", progress }),
    );
    onStatus({ kind: "busy", text: "wird geprüft" });
    const result = await complete(requested.ticket);
    if (result.message) {
      onStatus({ kind: "error", text: result.message });
      return false;
    }
    onStatus({ kind: "done", text: "Hochgeladen." });
    return true;
  } catch (error) {
    onStatus({
      kind: "error",
      text: error instanceof Error ? error.message : "Unbekannter Fehler.",
    });
    return false;
  }
}

export function statusText(status: UploadStatus): string {
  if (status.kind === "idle") return "";
  if (status.kind === "busy" && status.progress !== undefined) {
    return `${status.text} – ${status.progress} %`;
  }
  return status.text;
}
