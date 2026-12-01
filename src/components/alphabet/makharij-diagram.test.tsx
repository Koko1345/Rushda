import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { makharij, makharijStances } from "@/shared/makharij";
import { MakharijDiagram } from "./makharij-diagram";
import { makharijDrawing } from "./makharij-geometry";

describe("Makhārij-Zeichnung", () => {
  it("berechnet für jede Stellung gültige Pfade", () => {
    for (const stance of makharijStances) {
      const drawing = makharijDrawing(stance);
      expect(drawing.tongue, stance).toMatch(/^M[\d.]+ [\d.]+ C/);
      expect(drawing.tongue, stance).not.toContain("NaN");
      expect(drawing.lipLow, stance).not.toContain("NaN");
      expect(drawing.marks.length, stance).toBeGreaterThan(0);
    }
  });

  it("Nasenlaute: Luft durch die Nase, Gaumensegel gesenkt", () => {
    const nose = makharijDrawing("nun");
    const mouth = makharijDrawing("lam");
    expect(nose.flows).toHaveLength(1);
    expect(nose.flows[0]).toContain("330 210");
    expect(nose.velum).not.toBe(mouth.velum);
  });

  it("zeigt Stelle, Fachbegriff, Erklärung und einen beschrifteten Querschnitt", () => {
    const html = renderToStaticMarkup(
      <MakharijDiagram char="ق" makhraj={makharij.qaf!} />,
    );
    expect(html).toContain("Hinterster Zungenteil");
    expect(html).toContain("Aqṣā l-lisān");
    expect(html).toContain('role="img"');
    expect(html).toContain("ق entsteht an der Stelle");
    expect(html).toContain("Gaumensegel");
    expect(html).toContain("Beschriftung");
    // Arabisch in der Erklärung ist markiert.
    expect(html).toMatch(/<span lang="ar" dir="rtl"[^>]*>ك<\/span>/);
  });
});
