import "server-only";
import { and, asc, count, eq, max, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type CurrentUser, requireRole } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
} from "@/server/db/errors";
import { courses, lessons, sections } from "@/server/db/schema";
import {
  ConflictError,
  NotFoundError,
  parseInput,
  requireId,
  ValidationError,
} from "@/server/errors";
import { resolveSlug } from "@/server/services/slugs";
import {
  courseInputSchema,
  publishSchema,
  reorderSchema,
  sectionInputSchema,
} from "@/shared/schemas/content";

// Verwaltung von Bereichen und Kursen – nur ADMIN (siehe CLAUDE.md).
// Lektionen bearbeiten (auch Lehrer) kommt in services/lessons.ts.

const requireAdmin = (actor: CurrentUser | null) =>
  requireRole(actor, ["ADMIN"]);

const slugTaken = () =>
  new ValidationError({ slug: ["Dieser Slug ist hier schon vergeben."] });

const staleOrder = () =>
  new ConflictError(
    "Die Liste hat sich inzwischen geändert. Bitte lade die Seite neu.",
  );

const sectionNotFound = "Diesen Bereich gibt es nicht.";
const courseNotFound = "Dieses Level gibt es nicht.";

// ── Bereiche ─────────────────────────────────────────────────────────────

export type AdminSection = {
  id: string;
  slug: string;
  title: string;
  titleAr: string | null;
  description: string;
  parentId: string | null;
  parentTitle: string | null;
  courseCount: number;
};

const parentSection = alias(sections, "parent_section");

export async function listSectionsForAdmin(
  actor: CurrentUser | null,
): Promise<AdminSection[]> {
  requireAdmin(actor);
  return db
    .select({
      id: sections.id,
      slug: sections.slug,
      title: sections.title,
      titleAr: sections.titleAr,
      description: sections.description,
      parentId: sections.parentId,
      parentTitle: parentSection.title,
      courseCount: count(courses.id),
    })
    .from(sections)
    .leftJoin(courses, eq(courses.sectionId, sections.id))
    .leftJoin(parentSection, eq(sections.parentId, parentSection.id))
    .groupBy(sections.id, parentSection.id)
    .orderBy(asc(sections.sortOrder), asc(sections.title));
}

export type AdminSectionDetail = Omit<
  AdminSection,
  "courseCount" | "parentTitle"
> & {
  courses: {
    id: string;
    slug: string;
    title: string;
    published: boolean;
    lessonCount: number;
  }[];
};

export async function getSectionForAdmin(
  actor: CurrentUser | null,
  sectionId: string,
): Promise<AdminSectionDetail> {
  requireAdmin(actor);
  requireId(sectionId, sectionNotFound);
  const [section] = await db
    .select({
      id: sections.id,
      slug: sections.slug,
      title: sections.title,
      titleAr: sections.titleAr,
      description: sections.description,
      parentId: sections.parentId,
    })
    .from(sections)
    .where(eq(sections.id, sectionId));
  if (!section) {
    throw new NotFoundError(sectionNotFound);
  }
  const courseRows = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: courses.title,
      published: courses.published,
      lessonCount: count(lessons.id),
    })
    .from(courses)
    .leftJoin(lessons, eq(lessons.courseId, courses.id))
    .where(eq(courses.sectionId, sectionId))
    .groupBy(courses.id)
    .orderBy(asc(courses.sortOrder), asc(courses.title));
  return { ...section, courses: courseRows };
}

async function sectionSlugTaken(slug: string, exceptId?: string) {
  const rows = await db
    .select({ id: sections.id })
    .from(sections)
    .where(
      exceptId
        ? and(eq(sections.slug, slug), ne(sections.id, exceptId))
        : eq(sections.slug, slug),
    );
  return rows.length > 0;
}

/**
 * Nur eine Ebene Unterbereiche: Der übergeordnete Bereich muss existieren,
 * selbst oberster Bereich sein und darf nicht der Bereich selbst sein; ein
 * Bereich mit eigenen Unterbereichen kann nicht darunter hängen.
 */
async function assertValidParent(parentId: string | null, sectionId?: string) {
  if (parentId === null) return;
  const invalid = (message: string) =>
    new ValidationError({ parentId: [message] });
  if (parentId === sectionId) {
    throw invalid("Ein Bereich kann nicht sein eigener Unterbereich sein.");
  }
  const [parent] = await db
    .select({ parentId: sections.parentId })
    .from(sections)
    .where(eq(sections.id, parentId));
  if (!parent) {
    throw invalid("Diesen Bereich gibt es nicht.");
  }
  if (parent.parentId !== null) {
    throw invalid("Unterbereiche können keine eigenen Unterbereiche haben.");
  }
  if (sectionId) {
    const [children] = await db
      .select({ value: count() })
      .from(sections)
      .where(eq(sections.parentId, sectionId));
    if ((children?.value ?? 0) > 0) {
      throw invalid(
        "Dieser Bereich hat selbst Unterbereiche und kann deshalb nicht darunter hängen.",
      );
    }
  }
}

export async function createSection(actor: CurrentUser | null, input: unknown) {
  requireAdmin(actor);
  const data = parseInput(sectionInputSchema, input);
  await assertValidParent(data.parentId);
  const slug = await resolveSlug(data.slug, data.title, (s) =>
    sectionSlugTaken(s),
  );
  const [last] = await db
    .select({ value: max(sections.sortOrder) })
    .from(sections);
  try {
    const [created] = await db
      .insert(sections)
      .values({ ...data, slug, sortOrder: (last?.value ?? -1) + 1 })
      .returning({ id: sections.id });
    return created!;
  } catch (error) {
    // Falls jemand gleichzeitig denselben Slug angelegt hat.
    throw pgErrorCode(error) === PG_UNIQUE_VIOLATION ? slugTaken() : error;
  }
}

export async function updateSection(
  actor: CurrentUser | null,
  sectionId: string,
  input: unknown,
) {
  requireAdmin(actor);
  requireId(sectionId, sectionNotFound);
  const data = parseInput(sectionInputSchema, input);
  await assertValidParent(data.parentId, sectionId);
  const slug = await resolveSlug(data.slug, data.title, (s) =>
    sectionSlugTaken(s, sectionId),
  );
  try {
    const [updated] = await db
      .update(sections)
      .set({ ...data, slug })
      .where(eq(sections.id, sectionId))
      .returning({ id: sections.id });
    if (!updated) {
      throw new NotFoundError(sectionNotFound);
    }
    return updated;
  } catch (error) {
    throw pgErrorCode(error) === PG_UNIQUE_VIOLATION ? slugTaken() : error;
  }
}

/** Löscht einen Bereich – nur wenn er keine Kurse und Unterbereiche mehr enthält. */
export async function deleteSection(
  actor: CurrentUser | null,
  sectionId: string,
) {
  requireAdmin(actor);
  requireId(sectionId, sectionNotFound);
  const [usage] = await db
    .select({ value: count() })
    .from(courses)
    .where(eq(courses.sectionId, sectionId));
  if ((usage?.value ?? 0) > 0) {
    throw new ConflictError(
      "Der Bereich enthält noch Level. Lösche oder verschiebe sie zuerst.",
    );
  }
  const [children] = await db
    .select({ value: count() })
    .from(sections)
    .where(eq(sections.parentId, sectionId));
  if ((children?.value ?? 0) > 0) {
    throw new ConflictError(
      "Der Bereich hat noch Unterbereiche. Lösche oder verschiebe sie zuerst.",
    );
  }
  try {
    const deleted = await db
      .delete(sections)
      .where(eq(sections.id, sectionId))
      .returning({ id: sections.id });
    if (deleted.length === 0) {
      throw new NotFoundError(sectionNotFound);
    }
  } catch (error) {
    // Zweite Sicherung: ON DELETE RESTRICT in der Datenbank.
    if (pgErrorCode(error) === PG_FOREIGN_KEY_VIOLATION) {
      throw new ConflictError(
        "Der Bereich enthält noch Level, Unterbereiche oder Beiträge.",
      );
    }
    throw error;
  }
}

/** Neue Reihenfolge aller Bereiche (nach Drag-and-Drop). */
export async function reorderSections(
  actor: CurrentUser | null,
  orderedIds: unknown,
) {
  requireAdmin(actor);
  const ids = parseInput(reorderSchema, orderedIds);
  const existing = await db.select({ id: sections.id }).from(sections);
  assertSameIds(ids, existing);
  await db.transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx
        .update(sections)
        .set({ sortOrder: index })
        .where(eq(sections.id, id));
    }
  });
}

// ── Kurse ────────────────────────────────────────────────────────────────

export type AdminCourse = {
  id: string;
  sectionId: string;
  slug: string;
  title: string;
  description: string;
  published: boolean;
  section: { id: string; slug: string; title: string };
};

export async function getCourseForAdmin(
  actor: CurrentUser | null,
  courseId: string,
): Promise<AdminCourse> {
  requireAdmin(actor);
  requireId(courseId, courseNotFound);
  const [row] = await db
    .select({
      id: courses.id,
      sectionId: courses.sectionId,
      slug: courses.slug,
      title: courses.title,
      description: courses.description,
      published: courses.published,
      section: { id: sections.id, slug: sections.slug, title: sections.title },
    })
    .from(courses)
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(eq(courses.id, courseId));
  if (!row) {
    throw new NotFoundError(courseNotFound);
  }
  return row;
}

async function courseSlugTaken(
  sectionId: string,
  slug: string,
  exceptId?: string,
) {
  const conditions = [eq(courses.sectionId, sectionId), eq(courses.slug, slug)];
  if (exceptId) {
    conditions.push(ne(courses.id, exceptId));
  }
  const rows = await db
    .select({ id: courses.id })
    .from(courses)
    .where(and(...conditions));
  return rows.length > 0;
}

async function requireSectionExists(sectionId: string) {
  const [row] = await db
    .select({ id: sections.id })
    .from(sections)
    .where(eq(sections.id, sectionId));
  if (!row) {
    throw new ValidationError({ sectionId: ["Diesen Bereich gibt es nicht."] });
  }
}

async function nextCourseSortOrder(sectionId: string) {
  const [last] = await db
    .select({ value: max(courses.sortOrder) })
    .from(courses)
    .where(eq(courses.sectionId, sectionId));
  return (last?.value ?? -1) + 1;
}

/** Legt einen Kurs an – zunächst unveröffentlicht, am Ende des Bereichs. */
export async function createCourse(actor: CurrentUser | null, input: unknown) {
  requireAdmin(actor);
  const data = parseInput(courseInputSchema, input);
  await requireSectionExists(data.sectionId);
  const slug = await resolveSlug(data.slug, data.title, (s) =>
    courseSlugTaken(data.sectionId, s),
  );
  try {
    const [created] = await db
      .insert(courses)
      .values({
        ...data,
        slug,
        published: false,
        sortOrder: await nextCourseSortOrder(data.sectionId),
      })
      .returning({ id: courses.id });
    return created!;
  } catch (error) {
    throw pgErrorCode(error) === PG_UNIQUE_VIOLATION ? slugTaken() : error;
  }
}

/** Ändert Titel, Slug, Beschreibung – oder verschiebt den Kurs in einen anderen Bereich. */
export async function updateCourse(
  actor: CurrentUser | null,
  courseId: string,
  input: unknown,
) {
  const current = await getCourseForAdmin(actor, courseId);
  const data = parseInput(courseInputSchema, input);
  const moved = data.sectionId !== current.sectionId;
  if (moved) {
    await requireSectionExists(data.sectionId);
  }
  const slug = await resolveSlug(data.slug, data.title, (s) =>
    courseSlugTaken(data.sectionId, s, courseId),
  );
  try {
    await db
      .update(courses)
      .set({
        ...data,
        slug,
        // Beim Verschieben ans Ende des neuen Bereichs.
        ...(moved && { sortOrder: await nextCourseSortOrder(data.sectionId) }),
      })
      .where(eq(courses.id, courseId));
  } catch (error) {
    throw pgErrorCode(error) === PG_UNIQUE_VIOLATION ? slugTaken() : error;
  }
  return { id: courseId };
}

export async function setCoursePublished(
  actor: CurrentUser | null,
  courseId: string,
  published: unknown,
) {
  requireAdmin(actor);
  requireId(courseId, courseNotFound);
  const value = parseInput(publishSchema, published);
  const [updated] = await db
    .update(courses)
    .set({ published: value })
    .where(eq(courses.id, courseId))
    .returning({ id: courses.id });
  if (!updated) {
    throw new NotFoundError(courseNotFound);
  }
}

/** Löscht einen Kurs – nur wenn er keine Lektionen mehr enthält. */
export async function deleteCourse(
  actor: CurrentUser | null,
  courseId: string,
) {
  const course = await getCourseForAdmin(actor, courseId);
  const [usage] = await db
    .select({ value: count() })
    .from(lessons)
    .where(eq(lessons.courseId, courseId));
  if ((usage?.value ?? 0) > 0) {
    throw new ConflictError(
      "Das Level enthält noch Lektionen. Verschiebe oder lösche sie zuerst.",
    );
  }
  try {
    await db.delete(courses).where(eq(courses.id, courseId));
  } catch (error) {
    if (pgErrorCode(error) === PG_FOREIGN_KEY_VIOLATION) {
      throw new ConflictError("Das Level enthält noch Lektionen.");
    }
    throw error;
  }
  return { sectionId: course.sectionId };
}

/** Neue Reihenfolge der Kurse eines Bereichs (nach Drag-and-Drop). */
export async function reorderCourses(
  actor: CurrentUser | null,
  sectionId: string,
  orderedIds: unknown,
) {
  requireAdmin(actor);
  requireId(sectionId, sectionNotFound);
  const ids = parseInput(reorderSchema, orderedIds);
  const existing = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.sectionId, sectionId));
  assertSameIds(ids, existing);
  await db.transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx
        .update(courses)
        .set({ sortOrder: index })
        .where(and(eq(courses.id, id), eq(courses.sectionId, sectionId)));
    }
  });
}

// Die neue Reihenfolge muss genau dieselben Einträge enthalten wie die Datenbank –
// sonst hat sich die Liste inzwischen geändert (oder jemand schummelt IDs hinein).
function assertSameIds(ids: string[], existing: { id: string }[]) {
  const known = new Set(existing.map((row) => row.id));
  if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
    throw staleOrder();
  }
}
