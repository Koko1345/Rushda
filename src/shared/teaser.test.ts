import { describe, expect, it } from "vitest";
import { lessonTeaser, teaserMaxLength } from "@/shared/teaser";

describe("lessonTeaser", () => {
  it("liefert nur den ersten Absatz", () => {
    expect(lessonTeaser("Erster Absatz.\n\nZweiter Absatz.\n\nDritter.")).toBe(
      "Erster Absatz.",
    );
  });

  it("überspringt Überschriften am Anfang", () => {
    expect(lessonTeaser("# Titel\n\n## Unterpunkt\n\nText.\n\nMehr.")).toBe(
      "Text.",
    );
  });

  it("erkennt Absätze auch mit Leerzeichen in der Leerzeile", () => {
    expect(lessonTeaser("Eins\n  \nZwei")).toBe("Eins");
  });

  it("kürzt lange Absätze an einer Wortgrenze", () => {
    const teaser = lessonTeaser("wort ".repeat(200));
    expect(teaser.length).toBeLessThanOrEqual(teaserMaxLength + 2);
    expect(teaser.endsWith("wort …")).toBe(true);
  });

  it("kommt mit leerem Inhalt zurecht", () => {
    expect(lessonTeaser("")).toBe("");
    expect(lessonTeaser("\n\n")).toBe("");
  });
});
