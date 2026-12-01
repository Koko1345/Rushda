import { describe, expect, it } from "vitest";
import { markdownExcerpt } from "@/shared/excerpt";

describe("markdownExcerpt", () => {
  it("entfernt Formatierung und behält Arabisch", () => {
    expect(
      markdownExcerpt(
        "# Die Shadda\n\nDie **Shadda** ّ verdoppelt: [mehr](https://x.de)\n\n- بَّ",
      ),
    ).toBe("Die Shadda Die Shadda ّ verdoppelt: mehr بَّ");
  });

  it("schneidet an einer Wortgrenze ab", () => {
    const text = "wort ".repeat(100);
    const excerpt = markdownExcerpt(text, 50);
    expect(excerpt.length).toBeLessThanOrEqual(52);
    expect(excerpt.endsWith("wort …")).toBe(true);
  });

  it("lässt kurze Texte unverändert", () => {
    expect(markdownExcerpt("Kurz.")).toBe("Kurz.");
  });
});
