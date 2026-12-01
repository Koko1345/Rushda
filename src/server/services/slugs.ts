import "server-only";
import { ValidationError } from "@/server/errors";
import { slugify, slugMaxLength } from "@/shared/slug";

/**
 * Ermittelt den Slug für einen neuen/geänderten Eintrag.
 * - Selbst eingegebener Slug: muss frei sein, sonst Fehler am Feld "slug".
 * - Leerer Slug: wird aus dem Titel erzeugt; ist er vergeben, wird "-2", "-3" …
 *   angehängt.
 * `isTaken` prüft, ob ein Slug schon (von einem ANDEREN Eintrag) benutzt wird.
 */
export async function resolveSlug(
  requested: string,
  title: string,
  isTaken: (slug: string) => Promise<boolean>,
): Promise<string> {
  if (requested !== "") {
    if (await isTaken(requested)) {
      throw new ValidationError({
        slug: ["Dieser Slug ist hier schon vergeben."],
      });
    }
    return requested;
  }

  const base = slugify(title);
  if (base === "") {
    throw new ValidationError({
      slug: [
        "Der Titel enthält keine lateinischen Buchstaben – bitte gib einen Slug ein.",
      ],
    });
  }
  for (let n = 1; n < 100; n++) {
    const suffix = n === 1 ? "" : `-${n}`;
    const candidate = `${base.slice(0, slugMaxLength - suffix.length).replace(/-+$/, "")}${suffix}`;
    if (!(await isTaken(candidate))) {
      return candidate;
    }
  }
  throw new ValidationError({
    slug: ["Bitte gib einen eigenen Slug ein."],
  });
}
