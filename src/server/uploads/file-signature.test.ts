import { describe, expect, it } from "vitest";
import {
  detectKind,
  matchesDeclaredType,
} from "@/server/uploads/file-signature";

/** Baut einen Dateianfang aus Text- und Byte-Stücken (Rest mit Nullen). */
function header(...parts: (string | number[])[]): Uint8Array {
  const bytes: number[] = [];
  for (const part of parts) {
    if (typeof part === "string") {
      bytes.push(...[...part].map((c) => c.charCodeAt(0)));
    } else {
      bytes.push(...part);
    }
  }
  while (bytes.length < 64) bytes.push(0);
  return new Uint8Array(bytes);
}

const samples = {
  pdf: header("%PDF-1.7\n"),
  png: header([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  jpeg: header([0xff, 0xd8, 0xff, 0xe0]),
  webp: header("RIFF", [0, 0, 0, 0], "WEBPVP8 "),
  wav: header("RIFF", [0, 0, 0, 0], "WAVEfmt "),
  ogg: header("OggS"),
  webm: header([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84], "webm"),
  mp4: header([0, 0, 0, 0x20], "ftypisom"),
  m4a: header([0, 0, 0, 0x20], "ftypM4A "),
  mp3Id3: header("ID3", [0x04, 0x00]),
  mp3Frame: header([0xff, 0xfb, 0x90, 0x64]),
};

describe("detectKind", () => {
  it.each([
    ["pdf", samples.pdf],
    ["png", samples.png],
    ["jpeg", samples.jpeg],
    ["webp", samples.webp],
    ["wav", samples.wav],
    ["ogg", samples.ogg],
    ["webm", samples.webm],
    ["mp4", samples.mp4],
    ["mp4", samples.m4a],
    ["mp3", samples.mp3Id3],
    ["mp3", samples.mp3Frame],
  ])("erkennt %s", (kind, bytes) => {
    expect(detectKind(bytes)).toBe(kind);
  });

  it("findet %PDF- auch nach ein paar Vorspann-Bytes (laut PDF-Spezifikation erlaubt)", () => {
    expect(detectKind(header([0xef, 0xbb, 0xbf], "%PDF-1.4"))).toBe("pdf");
  });

  it.each([
    ["Windows-Programm (.exe)", header("MZ", [0x90, 0x00, 0x03])],
    ["Linux-Programm (ELF)", header([0x7f], "ELF")],
    ["HTML", header("<!DOCTYPE html><html>")],
    ["SVG", header('<svg xmlns="http://www.w3.org/2000/svg">')],
    ["JavaScript", header("alert(document.cookie)")],
    ["ZIP (z. B. .docx)", header("PK", [0x03, 0x04])],
    [
      "Matroska (.mkv, kein WebM)",
      header([0x1a, 0x45, 0xdf, 0xa3], "matroska"),
    ],
    ["QuickTime (.mov)", header([0, 0, 0, 0x14], "ftypqt  ")],
    ["HEIC-Foto", header([0, 0, 0, 0x18], "ftypheic")],
    ["AAC-Rohdaten (kein MP3)", header([0xff, 0xf1, 0x50, 0x80])],
    ["leere Datei", new Uint8Array(0)],
  ])("lehnt %s ab", (_label, bytes) => {
    expect(detectKind(bytes)).toBeNull();
  });
});

describe("matchesDeclaredType", () => {
  it("lehnt eine in .pdf umbenannte .exe ab (Roadmap Phase 3)", () => {
    // Der Browser meldet anhand der Endung "application/pdf" –
    // der Inhalt beginnt aber mit "MZ" (Windows-Programm).
    const exe = header("MZ", [0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04]);
    expect(matchesDeclaredType("application/pdf", exe)).toBe(false);
  });

  it("lehnt ein als PNG getarntes SVG ab", () => {
    expect(
      matchesDeclaredType("image/png", header("<svg onload=alert(1)>")),
    ).toBe(false);
  });

  it("lehnt passende Dateien mit falschem Typ ab (PNG als PDF)", () => {
    expect(matchesDeclaredType("application/pdf", samples.png)).toBe(false);
  });

  it("akzeptiert echte Dateien mit passendem Typ", () => {
    expect(matchesDeclaredType("application/pdf", samples.pdf)).toBe(true);
    expect(matchesDeclaredType("audio/mpeg", samples.mp3Id3)).toBe(true);
    expect(matchesDeclaredType("video/mp4", samples.mp4)).toBe(true);
    expect(matchesDeclaredType("image/jpeg", samples.jpeg)).toBe(true);
  });

  it("akzeptiert MP4-Container für Audio und Video", () => {
    expect(matchesDeclaredType("audio/mp4", samples.m4a)).toBe(true);
    expect(matchesDeclaredType("audio/mp4", samples.mp4)).toBe(true);
    expect(matchesDeclaredType("video/mp4", samples.m4a)).toBe(true);
  });

  it("verwechselt WAV und WebP nicht (beide beginnen mit RIFF)", () => {
    expect(matchesDeclaredType("audio/wav", samples.webp)).toBe(false);
    expect(matchesDeclaredType("image/webp", samples.wav)).toBe(false);
  });
});
