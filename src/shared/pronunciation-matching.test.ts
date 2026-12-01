import { describe, expect, it } from "vitest";
import { exerciseAudioEntries } from "@/shared/exercise-logic";
import { alphabetPronunciationEntries } from "@/shared/harakat";
import {
  baseName,
  duplicateTexts,
  foldTransliteration,
  matchFile,
  type PronunciationTarget,
  runLimited,
} from "@/shared/pronunciation-matching";
import { exerciseContentSchema } from "@/shared/schemas/exercises";

const targets: PronunciationTarget[] = [
  { text: "ب", transliteration: ["Bā"] },
  { text: "بَ", transliteration: ["ba"] },
  { text: "كَتَبَ", transliteration: ["kataba"] },
  { text: "كِتَابٌ", transliteration: ["kitābun"] },
  { text: "عَالِمٌ", transliteration: ["ʿālimun"] },
  { text: "سِ", transliteration: ["si"] },
  { text: "صِ", transliteration: ["ṣi"] },
  // Zwei Texte mit derselben Umschrift → mehrdeutig.
  { text: "قَلْبٌ", transliteration: ["qalbun"] },
  { text: "كَلْبٌ", transliteration: ["qalbun"] },
].map(({ text, transliteration }) => ({
  text,
  transliterations: transliteration,
}));

describe("Dateinamen zuordnen", () => {
  it("arabischer Dateiname → genau dieser Text (auch in NFD von macOS)", () => {
    expect(matchFile("كَتَبَ.mp3", targets)).toEqual({
      kind: "matched",
      text: "كَتَبَ",
      by: "arabic",
    });
    // Harakat in anderer Reihenfolge / zerlegt: wird normalisiert.
    expect(matchFile("كَتَبَ.m4a".normalize("NFD"), targets).kind).toBe(
      "matched",
    );
    expect(matchFile("ذَهَبَ.mp3", targets)).toEqual({ kind: "none" });
  });

  it("Umschrift: ohne Groß/klein, Leerzeichen, Bindestriche, Diakritika", () => {
    expect(matchFile("Kataba.MP3", targets)).toMatchObject({
      kind: "matched",
      text: "كَتَبَ",
    });
    expect(matchFile("kita-bun.wav", targets)).toMatchObject({
      text: "كِتَابٌ",
    });
    expect(matchFile("alimun.ogg", targets)).toMatchObject({
      text: "عَالِمٌ",
    });
  });

  it("streng vor locker: „ba“ = Silbe, „baa“ = Buchstabe Bā", () => {
    expect(matchFile("ba.mp3", targets)).toMatchObject({ text: "بَ" });
    expect(matchFile("baa.mp3", targets)).toMatchObject({ text: "ب" });
    expect(matchFile("bā.mp3", targets)).toMatchObject({ text: "ب" });
  });

  it("emphatische Laute: „si“ = سِ, „ṣi“ = صِ (streng); „sad“ findet ṣād (locker)", () => {
    expect(matchFile("si.wav", targets)).toMatchObject({ text: "سِ" });
    expect(matchFile("ṣi.wav", targets)).toMatchObject({ text: "صِ" });
    expect(
      matchFile("sad.mp3", [{ text: "ص", transliterations: ["Ṣād"] }]),
    ).toMatchObject({ text: "ص" });
  });

  it("mehrdeutig oder unbekannt → der Mensch entscheidet", () => {
    expect(matchFile("qalbun.mp3", targets)).toEqual({
      kind: "ambiguous",
      candidates: ["قَلْبٌ", "كَلْبٌ"],
    });
    expect(matchFile("Aufnahme 12.m4a", targets)).toEqual({ kind: "none" });
    expect(matchFile("---.mp3", targets)).toEqual({ kind: "none" });
  });

  it("Hilfen: Dateiendung, Falten, Doppelte", () => {
    expect(baseName("a.b.mp3")).toBe("a.b");
    expect(foldTransliteration("Dschalasa", true)).toBe("dschalasa");
    expect(foldTransliteration("ʾaḥad", false)).toBe("ahad");
    expect(foldTransliteration("ʾaḥad", true)).toBe("aḥad");
    expect(foldTransliteration("qāla", true)).toBe("qaala");
    expect([...duplicateTexts(["بَ", null, "بِ", "بَ"])]).toEqual(["بَ"]);
  });
});

describe("Texte mit Umschrift sammeln", () => {
  it("aus Übungen: Karten, Wörter, ganze Zeilen; Silben ohne Umschrift", () => {
    const syllables = exerciseContentSchema.parse({
      type: "SYLLABLE_READING",
      data: {
        words: [{ syllables: ["كَ", "تَ", "بَ"], transliteration: "kataba" }],
      },
    });
    expect(exerciseAudioEntries(syllables)).toEqual([
      { text: "كَ" },
      { text: "تَ" },
      { text: "بَ" },
      { text: "كَتَبَ", transliteration: "kataba" },
    ]);
    const text = exerciseContentSchema.parse({
      type: "TEXT_READING",
      data: {
        lines: [
          {
            words: [
              { text: "بِسْمِ", transliteration: "bismi" },
              { text: "ٱللَّهِ", transliteration: "llāhi" },
            ],
          },
        ],
      },
    });
    expect(exerciseAudioEntries(text).at(-1)).toEqual({
      text: "بِسْمِ ٱللَّهِ",
      transliteration: "bismi llāhi",
    });
  });

  it("aus der Buchstaben-Übersicht: Name und Grundsilben", () => {
    const entries = alphabetPronunciationEntries();
    expect(entries.slice(4, 8)).toEqual([
      { text: "ب", transliteration: "Bā" },
      { text: "بَ", transliteration: "ba" },
      { text: "بِ", transliteration: "bi" },
      { text: "بُ", transliteration: "bu" },
    ]);
  });
});

describe("runLimited", () => {
  it("höchstens n gleichzeitig, Ergebnisse in der richtigen Reihenfolge", async () => {
    let running = 0;
    let peak = 0;
    const tasks = Array.from({ length: 7 }, (_, index) => async () => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5 * (7 - index)));
      running--;
      return index * 2;
    });
    expect(await runLimited(tasks, 3)).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(peak).toBe(3);
    expect(await runLimited([], 3)).toEqual([]);
  });
});
