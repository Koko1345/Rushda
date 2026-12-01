// Reine Hilfen für scripts/tts-alphabet.ts (ohne Netz und Datenbank, getestet
// in tts-audio.test.ts): Rohdaten (PCM) in WAV verpacken, eine Silbenreihe an
// den Pausen in einzelne Silben schneiden, die Spracherkennung auswerten.

/** Abtastrate der Rohdaten von ElevenLabs (`output_format=pcm_22050`). */
export const ttsSampleRate = 22_050;

/** 16-Bit-Mono-PCM (little endian) → WAV-Datei. */
export function pcmToWav(pcm: Buffer, sampleRate = ttsSampleRate): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/** Lautstärke (RMS) je Fenster von `frameSeconds`. */
function frameLevels(pcm: Buffer, frameSamples: number): number[] {
  const samples = Math.floor(pcm.length / 2);
  const levels: number[] = [];
  for (let start = 0; start + frameSamples <= samples; start += frameSamples) {
    let sum = 0;
    for (let i = 0; i < frameSamples; i++) {
      const value = pcm.readInt16LE((start + i) * 2);
      sum += value * value;
    }
    levels.push(Math.sqrt(sum / frameSamples));
  }
  return levels;
}

export type Segment = { start: number; end: number }; // in Abtastwerten

/**
 * Findet die gesprochenen Abschnitte: Fenster lauter als `threshold`, kurze
 * Lücken (< `minGapSeconds`) gehören noch dazu, winzige Abschnitte
 * (< `minVoiceSeconds`) sind Knackser und fallen weg.
 */
export function voicedSegments(
  pcm: Buffer,
  {
    sampleRate = ttsSampleRate,
    frameSeconds = 0.02,
    threshold = 300,
    minGapSeconds = 0.12,
    minVoiceSeconds = 0.08,
  } = {},
): Segment[] {
  const frame = Math.round(sampleRate * frameSeconds);
  const levels = frameLevels(pcm, frame);
  const segments: Segment[] = [];
  let open: Segment | null = null;
  let silent = 0;
  const maxGap = Math.round(minGapSeconds / frameSeconds);
  levels.forEach((level, index) => {
    if (level > threshold) {
      if (!open) open = { start: index * frame, end: (index + 1) * frame };
      else open.end = (index + 1) * frame;
      silent = 0;
    } else if (open) {
      silent++;
      if (silent > maxGap) {
        segments.push(open);
        open = null;
        silent = 0;
      }
    }
  });
  if (open) segments.push(open);
  const minVoice = sampleRate * minVoiceSeconds;
  return segments.filter((segment) => segment.end - segment.start >= minVoice);
}

/**
 * Schneidet eine Silbenreihe („بَ ، بِ ، بُ“) in `count` Teile – nur wenn
 * genau so viele gesprochene Abschnitte da sind, sonst null. Etwas Rand
 * davor/danach, aber nie über die Mitte der Pause hinaus.
 */
export function splitAtPauses(
  pcm: Buffer,
  count: number,
  { sampleRate = ttsSampleRate, padBefore = 0.06, padAfter = 0.15 } = {},
): Buffer[] | null {
  const segments = voicedSegments(pcm, { sampleRate });
  if (segments.length !== count) return null;
  const total = Math.floor(pcm.length / 2);
  return segments.map((segment, index) => {
    const previous = segments[index - 1];
    const next = segments[index + 1];
    const lower = previous ? Math.round((previous.end + segment.start) / 2) : 0;
    const upper = next ? Math.round((segment.end + next.start) / 2) : total;
    const start = Math.max(
      lower,
      segment.start - Math.round(sampleRate * padBefore),
    );
    const end = Math.min(
      upper,
      segment.end + Math.round(sampleRate * padAfter),
    );
    return pcm.subarray(start * 2, end * 2);
  });
}

/** Länge in Sekunden. */
export const pcmSeconds = (pcm: Buffer, sampleRate = ttsSampleRate) =>
  pcm.length / 2 / sampleRate;

// ── Spracherkennung auswerten ────────────────────────────────────────────

/** Arabische Umschrift der Spracherkennung vergleichbar machen. */
export function normalizeHeard(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[ً-ٰٟـ]/g, "") // Harakat, Tatweel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[.,،؟?!:;"'«»\[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Hört die Erkennung den Buchstabennamen? Ein fehlendes Hamza am Ende zählt nicht. */
export function nameHeard(expected: string, heard: string): boolean {
  const a = normalizeHeard(expected).replace(/ء$/, "");
  const b = normalizeHeard(heard).replace(/ء$/, "");
  return a.length > 0 && a === b;
}

/**
 * Passt eine erkannte Silbenreihe zu Fatha, Kasra, Ḍamma? Drei Teile, jeder
 * beginnt mit dem Buchstaben (Alif: jede Hamza-Form), der zweite enthält ي
 * (langes oder kurzes i), der dritte و (u), der erste weder ي noch و.
 */
export function syllablesHeard(letter: string, heard: string): boolean {
  if (letter === "ا") {
    // Alif (mit Hamza): Die Erkennung schreibt „i“ oft als إ – deshalb die
    // Hamza-Formen hier NICHT vereinheitlichen.
    const raw = heard
      .normalize("NFC")
      .replace(/[ً-ٰٟـ]/g, "")
      .replace(/[.,،؟?!:;"'«»\[\]()]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    if (raw.length !== 3) return false;
    const [a, i, u] = raw as [string, string, string];
    return (
      /^[أاء]/.test(a) &&
      !/[يو]/.test(a) &&
      (/^إ/.test(i) || i.includes("ي")) &&
      /^[أاءؤ]/.test(u) &&
      u.includes("و")
    );
  }
  const parts = normalizeHeard(heard).split(" ").filter(Boolean);
  if (parts.length !== 3) return false;
  const base = normalizeHeard(letter);
  const [a, i, u] = parts as [string, string, string];
  return (
    parts.every((part) => part.startsWith(base)) &&
    !/[يو]/.test(a.slice(1)) &&
    i.slice(1).includes("ي") &&
    u.slice(1).includes("و")
  );
}
