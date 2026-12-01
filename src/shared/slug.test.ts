import { describe, expect, it } from "vitest";
import { slugify, slugMaxLength, slugPattern } from "@/shared/slug";

describe("slugify", () => {
  it.each([
    ["Arabisch lesen", "arabisch-lesen"],
    ["Fiqh für Anfänger", "fiqh-fuer-anfaenger"],
    ["Größe & Maß", "groesse-mass"],
    ["ÄÖÜ", "aeoeue"],
    ["ʿAqīda", "aqida"],
    ["Ṣalāh – das Gebet", "salah-das-gebet"],
    ["  Lektion 1:  Die Buchstaben!  ", "lektion-1-die-buchstaben"],
    ["Tajwid---Regeln", "tajwid-regeln"],
  ])("%s → %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("gibt bei rein arabischem Titel einen leeren Slug zurück", () => {
    expect(slugify("العقيدة")).toBe("");
  });

  it("kürzt auf die Höchstlänge ohne Bindestrich am Ende", () => {
    const slug = slugify(`${"wort ".repeat(40)}`);
    expect(slug.length).toBeLessThanOrEqual(slugMaxLength);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("erzeugt immer gültige Slugs (oder einen leeren)", () => {
    for (const title of ["Fiqh", "Sīra des Propheten ﷺ", "1. Teil", "a__b"]) {
      const slug = slugify(title);
      expect(slug === "" || slugPattern.test(slug)).toBe(true);
    }
  });
});
