import { describe, expect, it } from "vitest";
import { containsArabic, splitArabic } from "@/shared/arabic";

describe("splitArabic", () => {
  it("lässt rein deutschen Text unverändert", () => {
    expect(splitArabic("Nur Deutsch.")).toEqual([
      { text: "Nur Deutsch.", arabic: false },
    ]);
  });

  it("findet ein einzelnes arabisches Wort mitten im Satz", () => {
    expect(splitArabic("Das Wort كِتَاب heißt Buch.")).toEqual([
      { text: "Das Wort ", arabic: false },
      { text: "كِتَاب", arabic: true },
      { text: " heißt Buch.", arabic: false },
    ]);
  });

  it("fasst mehrere arabische Wörter zu einem Stück zusammen", () => {
    expect(splitArabic("Bismillah: بِسْمِ اللَّهِ الرَّحْمَٰنِ.")).toEqual([
      { text: "Bismillah: ", arabic: false },
      { text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ", arabic: true },
      { text: ".", arabic: false },
    ]);
  });

  it("behält Leerzeichen am Rand im deutschen Teil", () => {
    const parts = splitArabic("a ب b");
    expect(parts.map((p) => p.text).join("")).toBe("a ب b");
    expect(parts[1]).toEqual({ text: "ب", arabic: true });
  });

  it("erkennt rein arabischen Text als ein Stück", () => {
    expect(splitArabic("العقيدة")).toEqual([{ text: "العقيدة", arabic: true }]);
  });

  it("erkennt einzelne Harakat-Beispiele wie بَ", () => {
    expect(splitArabic("Fatha: بَ")).toEqual([
      { text: "Fatha: ", arabic: false },
      { text: "بَ", arabic: true },
    ]);
  });
});

describe("containsArabic", () => {
  it("unterscheidet arabischen und lateinischen Text", () => {
    expect(containsArabic("Fiqh")).toBe(false);
    expect(containsArabic("الفقه")).toBe(true);
    expect(containsArabic("Text mit ﷺ")).toBe(true);
  });
});
