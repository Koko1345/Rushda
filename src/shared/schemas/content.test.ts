import { describe, expect, it } from "vitest";
import {
  courseInputSchema,
  lessonInputSchema,
  sectionInputSchema,
} from "@/shared/schemas/content";

describe("sectionInputSchema", () => {
  it("setzt Standardwerte und macht leeren arabischen Titel zu null", () => {
    expect(sectionInputSchema.parse({ title: " Fiqh ", titleAr: "" })).toEqual({
      title: "Fiqh",
      titleAr: null,
      slug: "",
      description: "",
      parentId: null,
    });
  });

  it("übernimmt einen übergeordneten Bereich, leer = oberster Bereich", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    expect(
      sectionInputSchema.parse({ title: "Lesen", parentId: id }).parentId,
    ).toBe(id);
    expect(
      sectionInputSchema.parse({ title: "Lesen", parentId: "" }).parentId,
    ).toBeNull();
    expect(
      sectionInputSchema.safeParse({ title: "Lesen", parentId: "kein-uuid" })
        .success,
    ).toBe(false);
  });

  it("übernimmt einen arabischen Titel", () => {
    expect(
      sectionInputSchema.parse({ title: "Aqida", titleAr: "العقيدة" }).titleAr,
    ).toBe("العقيدة");
  });

  it("lehnt einen leeren Titel ab", () => {
    expect(sectionInputSchema.safeParse({ title: "  " }).success).toBe(false);
  });

  it.each(["Fiqh Grundlagen", "fiqh_grundlagen", "-fiqh", "fiqh--a", "ä"])(
    "lehnt den ungültigen Slug %j ab",
    (slug) => {
      expect(sectionInputSchema.safeParse({ title: "X", slug }).success).toBe(
        false,
      );
    },
  );

  it("normalisiert einen Slug in Großbuchstaben", () => {
    expect(sectionInputSchema.parse({ title: "X", slug: "Fiqh-1" }).slug).toBe(
      "fiqh-1",
    );
  });
});

describe("courseInputSchema", () => {
  it("verlangt eine gültige Bereichs-ID", () => {
    expect(
      courseInputSchema.safeParse({ sectionId: "abc", title: "Kurs" }).success,
    ).toBe(false);
    expect(
      courseInputSchema.safeParse({
        sectionId: "6f1c2e2a-1b7c-4c1e-9a55-0d2b1f0e6a11",
        title: "Kurs",
      }).success,
    ).toBe(true);
  });
});

describe("lessonInputSchema", () => {
  it("begrenzt die Länge des Inhalts", () => {
    const result = lessonInputSchema.safeParse({
      courseId: "6f1c2e2a-1b7c-4c1e-9a55-0d2b1f0e6a11",
      title: "Lektion",
      content: "x".repeat(100_001),
    });
    expect(result.success).toBe(false);
  });

  it("Kurzbeschreibung: optional, getrimmt, höchstens 200 Zeichen", () => {
    const base = {
      courseId: "6f1c2e2a-1b7c-4c1e-9a55-0d2b1f0e6a11",
      title: "Lektion",
    };
    expect(lessonInputSchema.parse(base).summary).toBe("");
    expect(
      lessonInputSchema.parse({ ...base, summary: "  Buchstaben hören  " })
        .summary,
    ).toBe("Buchstaben hören");
    expect(
      lessonInputSchema.safeParse({ ...base, summary: "x".repeat(201) })
        .success,
    ).toBe(false);
  });

  it("Lernziel: optional, getrimmt, höchstens 200 Zeichen", () => {
    const base = {
      courseId: "6f1c2e2a-1b7c-4c1e-9a55-0d2b1f0e6a11",
      title: "Lektion",
    };
    expect(lessonInputSchema.parse(base).goal).toBe("");
    expect(
      lessonInputSchema.parse({ ...base, goal: "  Ich kann alles.  " }).goal,
    ).toBe("Ich kann alles.");
    expect(
      lessonInputSchema.safeParse({ ...base, goal: "x".repeat(201) }).success,
    ).toBe(false);
  });
});
