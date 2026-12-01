// Zentrale Konfiguration der erlaubten Dateitypen und Höchstgrößen (CLAUDE.md,
// "Regeln für Datei-Uploads"). Liegt in `shared`, damit der Browser vorab prüfen
// kann (bequemer) – verbindlich prüft aber IMMER der Server.
// Nicht erlaubt: SVG, HTML, JavaScript, ausführbare Dateien – alles, was hier
// nicht steht.

export const materialTypes = [
  "PDF",
  "AUDIO",
  "VIDEO",
  "IMAGE",
  "OTHER",
] as const;
export type MaterialType = (typeof materialTypes)[number];

const MB = 1024 * 1024;

export const uploadRules = {
  PDF: { label: "PDF", maxBytes: 50 * MB, mimeTypes: ["application/pdf"] },
  AUDIO: {
    label: "Audio",
    maxBytes: 100 * MB,
    mimeTypes: ["audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav"],
  },
  VIDEO: {
    label: "Video",
    maxBytes: 2 * 1024 * MB,
    mimeTypes: ["video/mp4", "video/webm"],
  },
  IMAGE: {
    label: "Bild",
    maxBytes: 10 * MB,
    mimeTypes: ["image/png", "image/jpeg", "image/webp"],
  },
} as const;

export type UploadableType = keyof typeof uploadRules;
export type AllowedMimeType =
  (typeof uploadRules)[UploadableType]["mimeTypes"][number];

// Browser melden manche Typen unterschiedlich – auf die erlaubte Schreibweise abbilden.
const mimeAliases: Record<string, AllowedMimeType> = {
  "audio/mp3": "audio/mpeg",
  "audio/x-mp3": "audio/mpeg",
  "audio/x-mpeg": "audio/mpeg",
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/vnd.wave": "audio/wav",
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
};

/** Normalisiert einen gemeldeten MIME-Typ; `null`, wenn er nicht erlaubt ist. */
export function normalizeMimeType(mimeType: string): AllowedMimeType | null {
  const clean = mimeType.trim().toLowerCase().split(";")[0] ?? "";
  if (clean in mimeAliases) {
    return mimeAliases[clean]!;
  }
  for (const rule of Object.values(uploadRules)) {
    if ((rule.mimeTypes as readonly string[]).includes(clean)) {
      return clean as AllowedMimeType;
    }
  }
  return null;
}

/** Zu welcher Materialart gehört ein (erlaubter) MIME-Typ? */
export function materialTypeOf(mimeType: AllowedMimeType): UploadableType {
  for (const [type, rule] of Object.entries(uploadRules)) {
    if ((rule.mimeTypes as readonly string[]).includes(mimeType)) {
      return type as UploadableType;
    }
  }
  throw new Error(`Unbekannter MIME-Typ: ${mimeType}`);
}

export type DeclaredFileCheck =
  | { ok: true; mimeType: AllowedMimeType; type: UploadableType }
  | { ok: false; message: string };

/** Prüft die Angaben VOR dem Upload: Typ erlaubt? Größe im Rahmen? */
export function checkDeclaredFile(file: {
  mimeType: string;
  size: number;
}): DeclaredFileCheck {
  const mimeType = normalizeMimeType(file.mimeType);
  if (!mimeType) {
    return {
      ok: false,
      message:
        "Dieser Dateityp ist nicht erlaubt. Erlaubt sind PDF, MP3/M4A/OGG/WAV, MP4/WebM und PNG/JPEG/WebP.",
    };
  }
  const type = materialTypeOf(mimeType);
  const { maxBytes, label } = uploadRules[type];
  if (!Number.isInteger(file.size) || file.size <= 0) {
    return { ok: false, message: "Die Datei ist leer." };
  }
  if (file.size > maxBytes) {
    return {
      ok: false,
      message: `${label}-Dateien dürfen höchstens ${formatBytes(maxBytes)} groß sein.`,
    };
  }
  return { ok: true, mimeType, type };
}

/** 1536 → "1,5 KB", für Meldungen und Anzeigen. */
export function formatBytes(bytes: number): string {
  const units = ["Bytes", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const rounded =
    unit === 0 ? String(value) : value.toFixed(value < 10 ? 1 : 0);
  return `${rounded.replace(".", ",")} ${units[unit]}`;
}

/** Für das `accept`-Attribut des Datei-Auswahlfelds. */
export const acceptAttribute = Object.values(uploadRules)
  .flatMap((rule) => rule.mimeTypes)
  .join(",");

// Aussprache-Aufnahmen (Bereich "Arabisch lesen"): nur Audio, und klein – eine
// Silbe oder ein Wort dauert wenige Sekunden.
export const pronunciationRule = {
  label: "Aussprache",
  maxBytes: 10 * MB,
  mimeTypes: uploadRules.AUDIO.mimeTypes,
} as const;

/** Wie `checkDeclaredFile`, aber nur Audio bis zur Grenze für Aufnahmen. */
export function checkPronunciationFile(file: {
  mimeType: string;
  size: number;
}): DeclaredFileCheck {
  const mimeType = normalizeMimeType(file.mimeType);
  if (mimeType && materialTypeOf(mimeType) !== "AUDIO") {
    return {
      ok: false,
      message:
        "Für die Aussprache sind nur Audiodateien (MP3, M4A, OGG, WAV) erlaubt.",
    };
  }
  const checked = checkDeclaredFile(file);
  if (checked.ok && file.size > pronunciationRule.maxBytes) {
    return {
      ok: false,
      message: `Aufnahmen dürfen höchstens ${formatBytes(pronunciationRule.maxBytes)} groß sein.`,
    };
  }
  return checked;
}

export const pronunciationAccept = pronunciationRule.mimeTypes.join(",");

// Medien für Beiträge im Lern-Feed: Video, Bild oder Audio (kein PDF) – mit den
// Höchstgrößen von oben.
const postMediaTypes = ["VIDEO", "IMAGE", "AUDIO"] as const;
export type PostMediaType = (typeof postMediaTypes)[number];

/** Wie `checkDeclaredFile`, aber nur Video, Bild und Audio. */
export function checkPostMediaFile(file: {
  mimeType: string;
  size: number;
}): DeclaredFileCheck {
  const checked = checkDeclaredFile(file);
  if (
    checked.ok &&
    !(postMediaTypes as readonly string[]).includes(checked.type)
  ) {
    return {
      ok: false,
      message: "Für Beiträge sind Videos, Bilder und Audio erlaubt (kein PDF).",
    };
  }
  return checked;
}

export const postMediaAccept = postMediaTypes
  .flatMap((type) => uploadRules[type].mimeTypes)
  .join(",");
