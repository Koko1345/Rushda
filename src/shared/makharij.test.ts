import { describe, expect, it } from "vitest";
import { arabicLetters } from "@/shared/arabic-letters";
import { makharij, makharijRegions, makharijStances } from "@/shared/makharij";

describe("Makhārij", () => {
  it("jeder der 28 Buchstaben hat eine Stelle – keine verwaisten Einträge", () => {
    expect(Object.keys(makharij).sort()).toEqual(
      arabicLetters.map((letter) => letter.id).sort(),
    );
  });

  it("nur bekannte Bereiche und Stellungen, Texte ausgefüllt", () => {
    for (const [id, makhraj] of Object.entries(makharij)) {
      expect(makharijRegions[makhraj.region], id).toBeDefined();
      expect(makharijStances, id).toContain(makhraj.stance);
      expect(makhraj.place.length, id).toBeGreaterThan(0);
      expect(makhraj.term.length, id).toBeGreaterThan(0);
      expect(makhraj.description.length, id).toBeGreaterThan(0);
    }
  });

  it("jede Stellung wird von mindestens einem Buchstaben benutzt", () => {
    const used = new Set(Object.values(makharij).map((m) => m.stance));
    for (const stance of makharijStances)
      expect(used, stance).toContain(stance);
  });

  it("klassische Zuordnung: Rachen, Lippen, Hohlraum", () => {
    const region = (id: string) => makharij[id]!.region;
    for (const id of ["ha", "ain", "hha", "ghain", "kha"]) {
      expect(region(id), id).toBe("throat");
    }
    for (const id of ["ba", "mim", "fa", "waw"])
      expect(region(id), id).toBe("lips");
    expect(region("alif")).toBe("cavity");
    // ض liegt seitlich – die Zeichnung sagt das dazu.
    expect(makharij.dad!.note).toBeTruthy();
  });
});
