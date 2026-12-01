import { describe, expect, it } from "vitest";
import { ValidationError } from "@/server/errors";
import { resolveSlug } from "@/server/services/slugs";

const taken =
  (...slugs: string[]) =>
  async (slug: string) =>
    slugs.includes(slug);

describe("resolveSlug", () => {
  it("erzeugt den Slug aus dem Titel, wenn keiner angegeben ist", async () => {
    await expect(resolveSlug("", "Fiqh für Anfänger", taken())).resolves.toBe(
      "fiqh-fuer-anfaenger",
    );
  });

  it("hängt -2, -3 … an, wenn der erzeugte Slug vergeben ist", async () => {
    await expect(resolveSlug("", "Fiqh", taken("fiqh"))).resolves.toBe(
      "fiqh-2",
    );
    await expect(
      resolveSlug("", "Fiqh", taken("fiqh", "fiqh-2")),
    ).resolves.toBe("fiqh-3");
  });

  it("übernimmt einen freien, selbst eingegebenen Slug", async () => {
    await expect(resolveSlug("mein-kurs", "Egal", taken())).resolves.toBe(
      "mein-kurs",
    );
  });

  it("lehnt einen vergebenen, selbst eingegebenen Slug ab (statt umzubenennen)", async () => {
    await expect(
      resolveSlug("fiqh", "Fiqh", taken("fiqh")),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("verlangt bei rein arabischem Titel einen eigenen Slug", async () => {
    const error = await resolveSlug("", "العقيدة", taken()).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors).toHaveProperty("slug");
  });
});
