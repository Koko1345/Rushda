import "server-only";
import type { AllowedMimeType } from "@/shared/upload-config";

// Erkennt den ECHTEN Dateityp anhand der ersten Bytes ("Magic Bytes") – nicht
// anhand von Dateiname oder dem, was der Browser behauptet. So fällt z. B. eine
// in "skript.pdf" umbenannte .exe auf (sie beginnt mit "MZ", nicht mit "%PDF-").
// Bewusst nur für die wenigen erlaubten Typen (siehe upload-config.ts).
// Nachschlagen: https://en.wikipedia.org/wiki/List_of_file_signatures

/** Wie viele Bytes vom Dateianfang für die Erkennung gelesen werden. */
export const signatureBytes = 4096;

export type DetectedKind =
  "pdf" | "png" | "jpeg" | "webp" | "wav" | "ogg" | "webm" | "mp4" | "mp3";

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, i) => bytes[offset + i] === byte);

// Erlaubte "Marken" im MP4-Kopf (ISO Base Media). Nicht dabei: "qt  " (QuickTime
// .mov) und "heic" (iPhone-Fotos) – die laufen nicht in jedem Browser bzw. sind
// keine Videos.
// prettier-ignore
const mp4Brands = new Set([
  "isom", "iso2", "iso3", "iso4", "iso5", "iso6", "iso8", "iso9",
  "mp41", "mp42", "mp71", "avc1", "dash", "mmp4",
  "M4V ", "M4A ", "M4B ", "MSNV", "NDAS",
]);

/** Erkennt die Dateiart; `null`, wenn sie keiner erlaubten Art entspricht. */
export function detectKind(bytes: Uint8Array): DetectedKind | null {
  // PDF: "%PDF-" – laut PDF-Spezifikation irgendwo in den ersten 1024 Bytes.
  if (ascii(bytes, 0, 1024).includes("%PDF-")) {
    return "pdf";
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "png";
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return "jpeg";
  }
  if (ascii(bytes, 0, 4) === "RIFF") {
    const format = ascii(bytes, 8, 4);
    if (format === "WEBP") return "webp";
    if (format === "WAVE") return "wav";
    return null;
  }
  if (ascii(bytes, 0, 4) === "OggS") {
    return "ogg";
  }
  // WebM/Matroska beginnen gleich – nur WebM ist erlaubt (DocType "webm").
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) {
    return ascii(bytes, 0, 64).includes("webm") ? "webm" : null;
  }
  // MP4/M4A: Bytes 4–7 "ftyp", danach die Marke.
  if (ascii(bytes, 4, 4) === "ftyp") {
    return mp4Brands.has(ascii(bytes, 8, 4)) ? "mp4" : null;
  }
  // MP3: entweder ein ID3-Tag oder direkt ein MPEG-Audio-Frame (Layer III).
  if (ascii(bytes, 0, 3) === "ID3") {
    return "mp3";
  }
  const b0 = bytes[0] ?? 0;
  const b1 = bytes[1] ?? 0;
  const isFrameSync = b0 === 0xff && (b1 & 0xe0) === 0xe0;
  const isLayer3 = ((b1 >> 1) & 0b11) === 0b01;
  if (isFrameSync && isLayer3) {
    return "mp3";
  }
  return null;
}

// Welche erkannte Art passt zu welchem angegebenen MIME-Typ?
// MP4 ist ein Container für Audio UND Video – passt zu beiden.
const compatibleKinds: Record<AllowedMimeType, DetectedKind> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpeg",
  "image/webp": "webp",
  "audio/mpeg": "mp3",
  "audio/mp4": "mp4",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

/** Passt der Inhalt der Datei zum angegebenen (erlaubten) Typ? */
export function matchesDeclaredType(
  declared: AllowedMimeType,
  bytes: Uint8Array,
): boolean {
  return detectKind(bytes) === compatibleKinds[declared];
}
