import { simplePdf } from "../scripts/lib/pdf";
import { sineWav } from "../scripts/lib/wav";

// Winzige Testdateien, im Speicher erzeugt. Sie haben die richtigen "Magic Bytes"
// am Anfang (das prüft der Server) – abspielbar sind sie nicht, das ist hier egal.

function file(
  name: string,
  mimeType: string,
  ...parts: (string | number[])[]
): { name: string; mimeType: string; buffer: Buffer } {
  const bytes: number[] = [];
  for (const part of parts) {
    if (typeof part === "string") {
      bytes.push(...Buffer.from(part, "latin1"));
    } else {
      bytes.push(...part);
    }
  }
  while (bytes.length < 512) bytes.push(0);
  return { name, mimeType, buffer: Buffer.from(bytes) };
}

export const testFiles = {
  // Ein echtes PDF mit zwei Seiten – der Betrachter (pdf.js) zeichnet es.
  pdf: {
    name: "arbeitsblatt.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(simplePdf(["Arbeitsblatt", "Zweite Seite"])),
  },
  mp3: file(
    "aussprache.mp3",
    "audio/mpeg",
    "ID3",
    [0x04, 0, 0, 0, 0, 0, 0xff, 0xfb, 0x90, 0x64],
  ),
  mp4: file(
    "erklaerung.mp4",
    "video/mp4",
    [0, 0, 0, 0x18],
    "ftypisom",
    [0, 0, 2, 0],
    "isommp41",
  ),
  // Roadmap Phase 3: ein Windows-Programm, umbenannt in .pdf.
  exeAsPdf: file(
    "rechnung.pdf",
    "application/pdf",
    "MZ",
    [0x90, 0, 3, 0, 0, 0, 4, 0, 0, 0, 0xff, 0xff],
  ),
  // Eine echte, abspielbare WAV-Datei (kurzer Ton) für Aussprache-Uploads.
  wav: {
    name: "aussprache-sa.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(sineWav(440)),
  },
  // Ein PDF, als WAV ausgegeben – muss abgelehnt werden.
  pdfAsWav: file("aufnahme.wav", "audio/wav", "%PDF-1.4\n"),
};
