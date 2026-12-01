import { describe, expect, it } from "vitest";
import { isCurrentNav } from "@/components/layout/nav-links";

describe("isCurrentNav", () => {
  it("markiert die Seite und ihre Unterseiten", () => {
    expect(isCurrentNav("/verwaltung", "/verwaltung")).toBe(true);
    expect(isCurrentNav("/verwaltung", "/verwaltung/kurse/1")).toBe(true);
  });

  it("verwechselt keine ähnlichen Pfade und ignoriert Sprungmarken", () => {
    expect(isCurrentNav("/verwaltung", "/verwaltungen")).toBe(false);
    expect(isCurrentNav("/#bereiche", "/")).toBe(false);
  });
});
