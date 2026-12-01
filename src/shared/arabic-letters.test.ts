import { describe, expect, it } from "vitest";
import {
  arabicLetters,
  letterById,
  letterForms,
  tatweel,
} from "@/shared/arabic-letters";
import {
  alphabetPronunciationTexts,
  basicSyllables,
  basicSyllableTransliterations,
  connectsForward,
  joinableParts,
  normalizeArabic,
  pronunciationKey,
  stripHarakat,
} from "@/shared/harakat";

describe("Buchstaben", () => {
  it("hat genau 28 Buchstaben mit eindeutiger Kennung und Zeichen", () => {
    expect(arabicLetters).toHaveLength(28);
    expect(new Set(arabicLetters.map((l) => l.id)).size).toBe(28);
    expect(new Set(arabicLetters.map((l) => l.char)).size).toBe(28);
    for (const letter of arabicLetters) {
      expect([...letter.char]).toHaveLength(1);
      expect(letter.id).toMatch(/^[a-z]+$/);
    }
  });

  it("kennt genau die sechs nicht verbindenden Buchstaben", () => {
    const nonConnecting = arabicLetters
      .filter((l) => !l.connectsToNext)
      .map((l) => l.char)
      .join("");
    expect(nonConnecting).toBe("ادذرزو");
  });

  it("erzeugt vier Formen mit Tatweel", () => {
    expect(letterForms(letterById("ba")!)).toEqual({
      isolated: "ب",
      initial: `ب${tatweel}`,
      medial: `${tatweel}ب${tatweel}`,
      final: `${tatweel}ب`,
    });
  });

  it("nicht verbindende Buchstaben haben nur zwei verschiedene Formen", () => {
    const forms = letterForms(letterById("dal")!);
    expect(forms.initial).toBe(forms.isolated);
    expect(forms.medial).toBe(forms.final);
    expect(forms.final).toBe(`${tatweel}د`);
  });
});

describe("Normalisierung", () => {
  const shaddaFirst = "بَّ"; // ب + Shadda + Fatha
  const fathaFirst = "بَّ"; // ب + Fatha + Shadda

  it("macht verschieden getippte, gleich aussehende Silben gleich", () => {
    expect(shaddaFirst).not.toBe(fathaFirst);
    expect(normalizeArabic(shaddaFirst)).toBe(normalizeArabic(fathaFirst));
  });

  it("entfernt Leerraum am Rand und fasst Leerzeichen zusammen", () => {
    expect(normalizeArabic("  بِسْمِ   اللَّهِ ")).toBe(
      normalizeArabic("بِسْمِ اللَّهِ"),
    );
  });

  it("Aussprache-Schlüssel ignoriert Tatweel und unsichtbare Zeichen", () => {
    expect(pronunciationKey(`${tatweel}بَ‍`)).toBe(pronunciationKey("بَ"));
    expect(pronunciationKey("‏بَ")).toBe("بَ");
  });

  it("entfernt Harakat", () => {
    expect(stripHarakat("كِتَابٌ")).toBe("كتاب");
  });
});

describe("Grundsilben", () => {
  it("bildet Fatha, Kasra, Damma", () => {
    expect(basicSyllables("ب")).toEqual(["بَ", "بِ", "بُ"]);
  });

  it("hat passende Umschriften", () => {
    expect(basicSyllableTransliterations(letterById("shin")!)).toEqual([
      "scha",
      "schi",
      "schu",
    ]);
    expect(basicSyllableTransliterations(letterById("alif")!)).toEqual([
      "ʾa",
      "ʾi",
      "ʾu",
    ]);
  });

  it("nimmt bei Alif die Hamza als Träger", () => {
    expect(basicSyllables("ا")).toEqual(["أَ", "إِ", "أُ"]);
  });

  it("listet je Buchstabe den Namen und drei Silben – ohne Doppelte", () => {
    const texts = alphabetPronunciationTexts();
    expect(texts).toHaveLength(28 * 4);
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe("verbundene Silben", () => {
  it("erkennt, ob sich der letzte Buchstabe weiter verbindet", () => {
    expect(connectsForward("كَ")).toBe(true);
    expect(connectsForward("دَ")).toBe(false);
    expect(connectsForward("تَا")).toBe(false);
    expect(connectsForward("")).toBe(false);
  });

  it("setzt ZWJ nur an Grenzen, an denen die Buchstaben verbunden sind", () => {
    const zwj = "‍";
    expect(joinableParts(["كَ", "تَ", "بَ"])).toEqual([
      `كَ${zwj}`,
      `${zwj}تَ${zwj}`,
      `${zwj}بَ`,
    ]);
    // „دَرَسَ“: د und ر verbinden sich nicht nach links → keine Verbinder dort.
    expect(joinableParts(["دَ", "رَ", "سَ"])).toEqual(["دَ", "رَ", "سَ"]);
  });

  it("ergibt ohne die Verbinder wieder genau das Wort", () => {
    const parts = joinableParts(["مَدْ", "رَ", "سَةٌ"]);
    expect(parts.join("").replaceAll("‍", "")).toBe("مَدْرَسَةٌ");
  });
});
