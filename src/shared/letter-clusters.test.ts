import { describe, expect, it } from "vitest";
import { joinableParts, letterClusters, vowelOf } from "@/shared/harakat";

describe("letterClusters", () => {
  it("hängt Harakat, Schadda und Tanwīn an ihren Buchstaben", () => {
    expect(letterClusters("كِتَابٌ")).toEqual(["كِ", "تَ", "ا", "بٌ"]);
    expect(letterClusters("رَبَّنَا")).toEqual(["رَ", "بَّ", "نَ", "ا"]);
    expect(letterClusters("بِسْمِ")).toEqual(["بِ", "سْ", "مِ"]);
  });

  it("lässt Lām-Alif als einen Block (Ligatur)", () => {
    expect(letterClusters("لَا")).toEqual(["لَا"]);
    expect(letterClusters("سَلَامًا")).toEqual(["سَ", "لَا", "مً", "ا"]);
    expect(letterClusters("لِأَنَّ")).toEqual(["لِأَ", "نَّ"]);
  });

  it("lässt „Allāh“ als einen Block (mit und ohne Waṣla)", () => {
    expect(letterClusters("ٱللَّهُ")).toEqual(["ٱللَّهُ"]);
    expect(letterClusters("اللّٰهِ")).toEqual(["اللّٰهِ"]);
    expect(letterClusters("بِسْمِ ٱللَّهِ")).toEqual([
      "بِ",
      "سْ",
      "مِ",
      " ",
      "ٱللَّهِ",
    ]);
  });

  it("Tatweel und ZWJ bleiben am Buchstaben davor", () => {
    expect(letterClusters("بـ")).toEqual(["بـ"]);
    expect(letterClusters("بَ‍تَ")).toEqual(["بَ‍", "تَ"]);
  });

  it("zusammengesetzt ergibt sich wieder der Text", () => {
    for (const word of [
      "قُلُوبُهُمْ",
      "مُحَمَّدٌ",
      "ٱللَّهُ أَكْبَرُ",
      "فِي",
    ]) {
      expect(letterClusters(word).join("")).toBe(word);
    }
  });

  it("joinableParts: kein Verbinder vor einem Leerzeichen (Wortgrenze)", () => {
    // رَسُولِ اللَّهِ: das لِ am Wortende darf nicht in Verbindungsform stehen
    // (davor kein Verbinder, weil sich و nicht nach links verbindet).
    const parts = joinableParts(letterClusters("رَسُولِ اللَّهِ"));
    expect(parts.at(-3)).toBe("لِ");
    // بِسْمِ اللَّهِ: مِ verbindet sich nach rechts mit سْ, aber nicht nach links.
    expect(joinableParts(letterClusters("بِسْمِ اللَّهِ")).at(-3)).toBe("‍مِ");
    expect(parts.at(-2)).toBe(" ");
    expect(parts.at(-1)).toBe("اللَّهِ");
  });

  it("verträgt sich mit joinableParts (Verbinder nur an Verbindungen)", () => {
    expect(joinableParts(letterClusters("دَرَسَ"))).toEqual(["دَ", "رَ", "سَ"]);
    expect(joinableParts(letterClusters("كَتَبَ"))).toEqual([
      "كَ‍",
      "‍تَ‍",
      "‍بَ",
    ]);
  });
});

describe("vowelOf", () => {
  it("erkennt a, i, u – auch mit Schadda und als Tanwīn", () => {
    expect(["بَ", "بِ", "بُ", "بَّ", "بًا", "بٍ", "بٌ"].map(vowelOf)).toEqual([
      "a",
      "i",
      "u",
      "a",
      "a",
      "i",
      "u",
    ]);
  });

  it("kein Vokal: Sukūn, Langvokal-Buchstabe, Leerzeichen", () => {
    expect(["سْ", "ا", "و", " "].map(vowelOf)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});
