import { describe, expect, it } from "vitest";
import {
  checkPronunciationFile,
  checkDeclaredFile,
  formatBytes,
  normalizeMimeType,
  uploadRules,
} from "@/shared/upload-config";

const MB = 1024 * 1024;

describe("uploadRules (CLAUDE.md)", () => {
  it("hat genau die Höchstgrößen aus CLAUDE.md", () => {
    expect(uploadRules.PDF.maxBytes).toBe(50 * MB);
    expect(uploadRules.AUDIO.maxBytes).toBe(100 * MB);
    expect(uploadRules.VIDEO.maxBytes).toBe(2048 * MB);
    expect(uploadRules.IMAGE.maxBytes).toBe(10 * MB);
  });
});

describe("normalizeMimeType", () => {
  it.each([
    ["application/pdf", "application/pdf"],
    ["audio/mp3", "audio/mpeg"],
    ["audio/x-wav", "audio/wav"],
    ["audio/x-m4a", "audio/mp4"],
    ["image/jpg", "image/jpeg"],
    ["VIDEO/MP4", "video/mp4"],
    ["audio/ogg; codecs=opus", "audio/ogg"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeMimeType(input)).toBe(expected);
  });

  it.each([
    "image/svg+xml",
    "text/html",
    "application/javascript",
    "text/javascript",
    "application/x-msdownload",
    "application/octet-stream",
    "application/zip",
    "video/quicktime",
    "",
  ])("lehnt %j ab", (mime) => {
    expect(normalizeMimeType(mime)).toBeNull();
  });
});

describe("checkDeclaredFile", () => {
  it("akzeptiert ein PDF innerhalb der Grenze", () => {
    expect(
      checkDeclaredFile({ mimeType: "application/pdf", size: 3 * MB }),
    ).toEqual({ ok: true, mimeType: "application/pdf", type: "PDF" });
  });

  it("ordnet Typen der richtigen Materialart zu", () => {
    expect(checkDeclaredFile({ mimeType: "audio/mp3", size: 1 })).toMatchObject(
      { ok: true, type: "AUDIO", mimeType: "audio/mpeg" },
    );
    expect(
      checkDeclaredFile({ mimeType: "video/webm", size: 1 }),
    ).toMatchObject({ ok: true, type: "VIDEO" });
  });

  it.each([
    ["PDF", "application/pdf", 50 * MB],
    ["Bild", "image/png", 10 * MB],
    ["Audio", "audio/mpeg", 100 * MB],
    ["Video", "video/mp4", 2048 * MB],
  ])("%s: genau am Limit ok, ein Byte mehr nicht", (_label, mimeType, max) => {
    expect(checkDeclaredFile({ mimeType, size: max }).ok).toBe(true);
    expect(checkDeclaredFile({ mimeType, size: max + 1 }).ok).toBe(false);
  });

  it("lehnt leere Dateien und unsinnige Größen ab", () => {
    for (const size of [0, -1, 1.5, Number.NaN]) {
      expect(checkDeclaredFile({ mimeType: "image/png", size }).ok).toBe(false);
    }
  });

  it("nennt bei SVG eine verständliche Meldung", () => {
    const result = checkDeclaredFile({ mimeType: "image/svg+xml", size: 100 });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toContain("nicht erlaubt");
  });
});

describe("formatBytes", () => {
  it.each([
    [512, "512 Bytes"],
    [1536, "1,5 KB"],
    [50 * MB, "50 MB"],
    [2048 * MB, "2,0 GB"],
  ])("%d → %s", (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text);
  });
});

describe("checkPronunciationFile", () => {
  it("erlaubt Audio bis 10 MB", () => {
    expect(checkPronunciationFile({ mimeType: "audio/mp3", size: MB })).toEqual(
      {
        ok: true,
        mimeType: "audio/mpeg",
        type: "AUDIO",
      },
    );
  });

  it.each([
    ["PDF", "application/pdf", MB],
    ["Video", "video/mp4", MB],
    ["Bild", "image/png", MB],
    ["SVG", "image/svg+xml", MB],
    ["zu große Aufnahme", "audio/wav", 10 * MB + 1],
    ["leere Datei", "audio/ogg", 0],
  ])("lehnt %s ab", (_label, mimeType, size) => {
    expect(checkPronunciationFile({ mimeType, size }).ok).toBe(false);
  });
});
