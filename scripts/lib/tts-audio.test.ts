import { describe, expect, it } from "vitest";
import {
  nameHeard,
  pcmToWav,
  splitAtPauses,
  syllablesHeard,
  voicedSegments,
} from "./tts-audio";

const rate = 22_050;

/** Testsignal: abwechselnd Ton (laut) und Stille, Längen in Sekunden. */
function signal(pattern: [kind: "ton" | "stille", seconds: number][]): Buffer {
  const chunks = pattern.map(([kind, seconds]) => {
    const samples = Math.round(rate * seconds);
    const buffer = Buffer.alloc(samples * 2);
    if (kind === "ton") {
      for (let i = 0; i < samples; i++) {
        buffer.writeInt16LE(Math.round(Math.sin(i / 5) * 8000), i * 2);
      }
    }
    return buffer;
  });
  return Buffer.concat(chunks);
}

describe("WAV und Schneiden", () => {
  it("pcmToWav schreibt einen gültigen Kopf (RIFF/WAVE, 16 Bit mono)", () => {
    const wav = pcmToWav(Buffer.alloc(100));
    expect(wav.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(wav.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(wav.readUInt32LE(24)).toBe(rate);
    expect(wav.readUInt32LE(40)).toBe(100);
    expect(wav.length).toBe(144);
  });

  it("findet drei Silben, getrennt durch Pausen", () => {
    const pcm = signal([
      ["stille", 0.1],
      ["ton", 0.3],
      ["stille", 0.5],
      ["ton", 0.3],
      ["stille", 0.5],
      ["ton", 0.3],
      ["stille", 0.2],
    ]);
    expect(voicedSegments(pcm)).toHaveLength(3);
    const parts = splitAtPauses(pcm, 3);
    expect(parts).not.toBeNull();
    // Jeder Teil: Silbe (0,3 s) plus etwas Rand, aber deutlich kürzer als das Ganze.
    for (const part of parts!) {
      const seconds = part.length / 2 / rate;
      expect(seconds).toBeGreaterThan(0.3);
      expect(seconds).toBeLessThan(0.6);
    }
  });

  it("kurze Lücken innerhalb einer Silbe trennen nicht; Knackser zählen nicht", () => {
    const pcm = signal([
      ["ton", 0.2],
      ["stille", 0.06], // kurze Lücke → gleiche Silbe
      ["ton", 0.2],
      ["stille", 0.5],
      ["ton", 0.02], // Knackser
      ["stille", 0.5],
      ["ton", 0.3],
    ]);
    expect(voicedSegments(pcm)).toHaveLength(2);
    expect(splitAtPauses(pcm, 3)).toBeNull();
  });
});

describe("Spracherkennung auswerten", () => {
  it("Namen: Harakat, Satzzeichen und Hamza am Ende sind egal", () => {
    expect(nameHeard("بَاء", "باء.")).toBe(true);
    expect(nameHeard("بَاء", "با")).toBe(true);
    expect(nameHeard("أَلِف", "ألف")).toBe(true);
    expect(nameHeard("عَيْن", "أين؟")).toBe(false);
    expect(nameHeard("بَاء", "")).toBe(false);
  });

  it("Silben: drei Teile, Buchstabe vorn, a – i – u", () => {
    expect(syllablesHeard("ب", "با بي بو")).toBe(true);
    expect(syllablesHeard("ب", "ب، بي، بو")).toBe(true);
    expect(syllablesHeard("ت", "تا دي تو")).toBe(false); // تِ als „di“ gehört
    expect(syllablesHeard("ع", "آه، آي، أوو.")).toBe(false); // ʿAin fehlt
    expect(syllablesHeard("ب", "بابيبو")).toBe(false); // nicht getrennt
    expect(syllablesHeard("و", "وا وي وو")).toBe(true);
  });

  it("Alif: Hamza-Formen, „i“ als إ", () => {
    expect(syllablesHeard("ا", "أ، إ، أو")).toBe(true);
    expect(syllablesHeard("ا", "أ، إ، أو، أو")).toBe(false); // vier Teile
  });
});
