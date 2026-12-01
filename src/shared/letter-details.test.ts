import { describe, expect, it } from "vitest";
import { containsArabic } from "@/shared/arabic";
import { arabicLetters } from "@/shared/arabic-letters";
import { letterDetails } from "@/shared/letter-details";

describe("Infos auf den Buchstabenseiten", () => {
  it("gibt es für jeden der 28 Buchstaben – und keine überzähligen", () => {
    expect(Object.keys(letterDetails).sort()).toEqual(
      arabicLetters.map((l) => l.id).sort(),
    );
    for (const letter of arabicLetters) {
      const details = letterDetails[letter.id]!;
      expect(details.articulation.length, letter.id).toBeGreaterThan(10);
      expect(details.confusions.length, letter.id).toBeGreaterThan(0);
    }
  });

  it("jede Verwechslung nennt den anderen Buchstaben auf Arabisch", () => {
    for (const [id, details] of Object.entries(letterDetails)) {
      for (const item of details.confusions) {
        expect(containsArabic(item), `${id}: ${item}`).toBe(true);
      }
    }
  });

  it("„stark betont“ steht nicht doppelt (der Kasten oben erklärt es schon)", () => {
    for (const details of Object.values(letterDetails)) {
      expect(details.articulation).not.toMatch(/stark betont/i);
    }
  });

  it("Sonnen-/Mondbuchstabe steht nicht mehr auf den Buchstabenseiten", () => {
    for (const [id, details] of Object.entries(letterDetails)) {
      const text = [...details.confusions, ...details.notes].join(" ");
      expect(text, id).not.toMatch(/Sonnenbuchstab|Mondbuchstab/);
    }
  });

  it("nicht verbindende Buchstaben sagen das auch", () => {
    for (const letter of arabicLetters) {
      const notes = letterDetails[letter.id]!.notes.join(" ");
      expect(notes.includes("Verbindet sich nie"), letter.id).toBe(
        !letter.connectsToNext,
      );
    }
  });
});
