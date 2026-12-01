import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getPageUser } from "@/server/auth/page";
import { NotFoundError } from "@/server/errors";
import { getAlphabet } from "@/server/services/alphabet";
import { getMyProgress } from "@/server/services/progress";
import {
  getCourse,
  getLesson,
  getSection,
  getSectionTree,
  listSections,
} from "@/server/services/catalog";

// Daten für die öffentlichen Seiten. `cache` sorgt dafür, dass Seite und
// `generateMetadata` (Titel im Browser-Tab) die Daten nur einmal laden.
// NotFoundError aus dem Service → Next.js-404-Seite.

export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    throw error;
  }
}

export const loadSections = cache(async () =>
  listSections(await getPageUser()),
);

/** Startseite: nur oberste Bereiche, auch ohne sichtbaren Kurs („Bald verfügbar“). */
export const loadHomeSections = cache(async () =>
  listSections(await getPageUser(), { topLevel: true }),
);

export const loadSection = cache(async (sectionSlug: string) =>
  orNotFound(getSection(await getPageUser(), sectionSlug)),
);

export const loadSectionTree = cache(async (sectionSlug: string) =>
  orNotFound(getSectionTree(await getPageUser(), sectionSlug)),
);

export const loadCourse = cache(
  async (sectionSlug: string, courseSlug: string) =>
    orNotFound(getCourse(await getPageUser(), sectionSlug, courseSlug)),
);

export const loadLesson = cache(
  async (sectionSlug: string, courseSlug: string, lessonSlug: string) =>
    orNotFound(
      getLesson(await getPageUser(), sectionSlug, courseSlug, lessonSlug),
    ),
);

export const loadAlphabet = cache(async () => getAlphabet());

/** Eigener Fortschritt – `null` für Besucher. */
export const loadMyProgress = cache(async () => {
  const user = await getPageUser();
  return user ? getMyProgress(user) : null;
});
