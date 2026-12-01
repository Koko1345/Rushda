import { describe, expect, it } from "vitest";
import { buildPrefixQuery, normalizeSearchText } from "@/shared/search";

describe("normalizeSearchText", () => {
  it("entfernt Harakat und Tatweel", () => {
    expect(normalizeSearchText("كَتَبَ")).toBe("كتب");
    expect(normalizeSearchText("بِسْمِ ٱللَّهِ")).toBe("بسم الله");
    expect(normalizeSearchText("ـَ")).toBe("");
  });

  it("vereinheitlicht Alif-Formen", () => {
    expect(normalizeSearchText("أحمد إسلام آمين")).toBe("احمد اسلام امين");
  });

  it("lässt Deutsch und Umschrift unverändert", () => {
    expect(normalizeSearchText("Ṭahāra – Reinheit")).toBe("Ṭahāra – Reinheit");
  });
});

describe("buildPrefixQuery", () => {
  it("macht aus jedem Wort eine Präfix-Suche, alle müssen passen", () => {
    expect(buildPrefixQuery("Kurze Vokale")).toBe("kurze:* & vokale:*");
  });

  it("sucht Arabisch ohne Harakat", () => {
    expect(buildPrefixQuery("طَهَارَة")).toBe("طهارة:*");
  });

  it("lässt keine tsquery-Sonderzeichen durch", () => {
    expect(buildPrefixQuery("a & b | !c:* (d)")).toBe("a:* & b:* & c:* & d:*");
    expect(buildPrefixQuery("' ; DROP TABLE lessons; --")).toBe(
      "drop:* & table:* & lessons:*",
    );
  });

  it("gibt null zurück, wenn nichts übrig bleibt", () => {
    expect(buildPrefixQuery("  !!! ")).toBeNull();
    expect(buildPrefixQuery("")).toBeNull();
  });

  it("begrenzt die Anzahl der Wörter", () => {
    const query = buildPrefixQuery("a b c d e f g h i j k");
    expect(query?.split(" & ")).toHaveLength(8);
  });
});
