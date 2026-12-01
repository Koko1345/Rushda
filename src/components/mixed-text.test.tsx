import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArabicText, MixedText } from "@/components/mixed-text";

describe("ArabicText", () => {
  it("setzt immer lang, dir und die Klasse für die Größe", () => {
    expect(renderToStaticMarkup(<ArabicText>بَ</ArabicText>)).toBe(
      '<span lang="ar" dir="rtl" class="arabic">بَ</span>',
    );
  });

  it("bringt bei großen Stufen eine eigene Zeilenhöhe mit (Harakat!)", () => {
    const html = renderToStaticMarkup(
      <ArabicText size="display" className="text-emerald-700">
        ب
      </ArabicText>,
    );
    expect(html).toContain("text-7xl");
    expect(html).toMatch(/leading-\[1\.\d\]/);
    expect(html).toContain("text-emerald-700");
  });
});

describe("MixedText", () => {
  it("markiert nur die arabischen Stellen", () => {
    expect(renderToStaticMarkup(<MixedText text="Buch: كِتَاب" />)).toBe(
      'Buch: <span lang="ar" dir="rtl" class="arabic">كِتَاب</span>',
    );
  });
});
