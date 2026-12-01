import { describe, expect, it } from "vitest";
import {
  contentBlockAudioTexts,
  contentBlocksIn,
  harakatTableExamples,
  soundPairs,
  wordTableRows,
} from "@/shared/content-blocks";
import { alphabetPronunciationTexts } from "@/shared/harakat";

describe("Blöcke im Lektionstext", () => {
  it("findet die Kennungen der Code-Blöcke", () => {
    const text =
      "Text\n\n```harakat-tabelle\n```\n\n```js\nlet a;\n```\n\n```buchstaben-formen\n```";
    expect([...contentBlocksIn(text)].sort()).toEqual([
      "buchstaben-formen",
      "harakat-tabelle",
      "js",
    ]);
  });

  it("Harakat-Tabelle: Bā, Wāw, Yā mit Fatḥa, Kasra, Ḍamma", () => {
    const examples = harakatTableExamples();
    expect(examples.map((row) => row.map((e) => e.transliteration))).toEqual([
      ["ba", "wa", "ya"],
      ["bi", "wi", "yi"],
      ["bu", "wu", "yu"],
    ]);
    expect(examples[0]!.map((e) => e.text)).toEqual(["بَ", "وَ", "يَ"]);
  });

  it("braucht genau die neun Silben – alle aus der Buchstaben-Übersicht", () => {
    const texts = contentBlockAudioTexts("```harakat-tabelle\n```");
    expect(texts).toHaveLength(9);
    const alphabet = new Set(alphabetPronunciationTexts());
    for (const text of texts) expect(alphabet.has(text)).toBe(true);
  });

  it("ohne Ton-Block keine Aufnahmen", () => {
    expect(contentBlockAudioTexts("```buchstaben-formen\n```")).toEqual([]);
    expect(contentBlockAudioTexts("harakat-tabelle im Fließtext")).toEqual([]);
  });

  it("Laute vergleichen: acht Paare, je die Silbe mit Fatḥa", () => {
    const pairs = soundPairs();
    expect(pairs).toHaveLength(8);
    expect(pairs[0]).toMatchObject({
      first: { char: "س", text: "سَ", transliteration: "sa" },
      second: { char: "ص", text: "صَ", transliteration: "ṣa" },
    });
    // 14 verschiedene Silben (ح und ذ kommen zweimal vor), alle mit Aufnahme
    // aus der Buchstaben-Übersicht.
    const texts = contentBlockAudioTexts("```laute-vergleich\n```");
    expect(texts).toHaveLength(14);
    const alphabet = new Set(alphabetPronunciationTexts());
    for (const text of texts) expect(alphabet.has(text)).toBe(true);
  });

  it("Wörter-Block: Zeilen lesen, Aufnahmen für jedes Wort", () => {
    expect(wordTableRows("مِنْ | min | von\n\n قُلْ |qul| sag!\n")).toEqual([
      { text: "مِنْ", transliteration: "min", meaning: "von" },
      { text: "قُلْ", transliteration: "qul", meaning: "sag!" },
    ]);
    const text =
      "Text\n\n```woerter\nمِنْ | min | von\nقُلْ | qul | sag!\n```\n\nmehr";
    expect(contentBlockAudioTexts(text)).toEqual(["مِنْ", "قُلْ"]);
    expect(contentBlocksIn(text).has("woerter")).toBe(true);
  });
});
