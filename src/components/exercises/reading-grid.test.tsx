import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readingGridDataSchema } from "@/shared/schemas/exercises";
import { ReadingGridPlayer } from "./reading-grid";

const data = (extra: Record<string, unknown>) =>
  readingGridDataSchema.parse({
    cards: [
      { text: "كَتَبَ", transliteration: "kataba" },
      { text: "دَرَسَ", transliteration: "darasa" },
    ],
    ...extra,
  });

describe("Lesetafel: Reihenfolge", () => {
  it("zeigt normalerweise „Der Reihe nach“ und „Gemischt“", () => {
    const html = renderToStaticMarkup(
      <ReadingGridPlayer data={data({})} audio={{}} />,
    );
    expect(html).toContain("Gemischt");
    expect(html).toContain("Der Reihe nach");
  });

  it("„Nur der Reihe nach“: keine Knöpfe zur Reihenfolge, auch wenn gemischt beginnen an ist", () => {
    const html = renderToStaticMarkup(
      <ReadingGridPlayer
        data={data({ fixedOrder: true, startShuffled: true })}
        audio={{}}
      />,
    );
    expect(html).not.toContain("Gemischt");
    expect(html).not.toContain("Der Reihe nach");
    expect(html).toContain("Umschrift");
    // Karten in der Reihenfolge der Tafel.
    expect(html.indexOf("Karte 1: كَتَبَ")).toBeGreaterThan(-1);
  });

  it("„Ohne Quiz“: kein Knopf „Quiz“", () => {
    const withQuiz = renderToStaticMarkup(
      <ReadingGridPlayer data={data({})} audio={{}} />,
    );
    const without = renderToStaticMarkup(
      <ReadingGridPlayer data={data({ hideQuiz: true })} audio={{}} />,
    );
    expect(withQuiz).toMatch(/>Quiz<\/button>/);
    expect(without).not.toMatch(/>Quiz<\/button>/);
  });
});
