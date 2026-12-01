// EINMALIG für bestehende Datenbanken (lokal): neue Bereiche auf der
// Startseite (November 2026). Die Startdaten ändern bestehende Bereiche nie –
// deshalb dieses Skript:
//
// - „Arabisch lesen“ heißt jetzt „Arabisch“ (Adresse /bereiche/arabisch-lesen bleibt)
// - neuer Bereich „Wissen – ʿIlm“: die bisherigen Bereiche Fiqh und Aqida
//   werden dort zu den Levels „Fiqh“ und „Aqida“ (samt Lektionen; Beiträge im
//   Lern-Feed ziehen mit), die leeren alten Bereiche werden gelöscht
// - neuer Bereich „Exklusive Inhalte“ (noch leer → „Bald verfügbar“)
// - LÖSCHT ENDGÜLTIG den Bereich „Test“ (mit allen Levels, Lektionen, Übungen,
//   Quizzen, Karteikarten, Dateien – auch im Speicher) und das leere Level
//   „test“ in Aqida
// - ruft danach die Startdaten auf (Kurzbeschreibungen usw.)
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/restructure-sections.ts
//       zeigt nur, was passieren würde
//   … scripts/restructure-sections.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen den Aufbau aus den Startdaten).
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db";
import {
  courses,
  exercises,
  flashcards,
  lessons,
  materials,
  posts,
  quizzes,
  sections,
} from "@/server/db/schema";
import { seedContent } from "@/server/seed/seed-content";
import { seedSections } from "@/server/seed/data";
import { deleteObject } from "@/server/storage";

/** Bisheriger Bereich/Level → neues Level im Bereich „Wissen“. */
const moves = [
  { fromSection: "fiqh", fromCourse: "grundlagen-der-reinheit", to: "fiqh" },
  { fromSection: "aqida", fromCourse: "saeulen-des-glaubens", to: "aqida" },
];
/** Endgültig zu löschende Levels (Bereich, Level); null = alle Levels des Bereichs. */
const removals: { section: string; course: string | null }[] = [
  { section: "test", course: null },
  { section: "aqida", course: "test" },
];
const removedSections = ["test", "fiqh", "aqida"];

function seedSection(slug: string) {
  const section = seedSections.find((entry) => entry.slug === slug);
  if (!section) throw new Error(`Startdaten ohne Bereich „${slug}“.`);
  return section;
}

async function sectionId(slug: string) {
  const [row] = await db
    .select({ id: sections.id })
    .from(sections)
    .where(eq(sections.slug, slug));
  return row?.id ?? null;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Nur für die lokale Entwicklung gedacht.");
  }
  const execute = process.argv.includes("--ausfuehren");

  // 1. Was verschoben wird
  const moving: { id: string; title: string; to: string }[] = [];
  for (const move of moves) {
    const [course] = await db
      .select({ id: courses.id, title: courses.title })
      .from(courses)
      .innerJoin(sections, eq(courses.sectionId, sections.id))
      .where(
        and(
          eq(sections.slug, move.fromSection),
          eq(courses.slug, move.fromCourse),
        ),
      );
    if (course) moving.push({ ...course, to: move.to });
  }

  // 2. Was gelöscht wird
  const doomedCourses: { id: string; title: string; section: string }[] = [];
  for (const removal of removals) {
    const rows = await db
      .select({ id: courses.id, title: courses.title, section: sections.title })
      .from(courses)
      .innerJoin(sections, eq(courses.sectionId, sections.id))
      .where(
        removal.course === null
          ? eq(sections.slug, removal.section)
          : and(
              eq(sections.slug, removal.section),
              eq(courses.slug, removal.course),
            ),
      );
    doomedCourses.push(...rows);
  }
  const doomedCourseIds = doomedCourses.map((course) => course.id);
  const doomedLessons =
    doomedCourseIds.length > 0
      ? await db
          .select({ id: lessons.id, title: lessons.title })
          .from(lessons)
          .where(inArray(lessons.courseId, doomedCourseIds))
      : [];
  const doomedLessonIds = doomedLessons.map((lesson) => lesson.id);
  const doomedFiles =
    doomedLessonIds.length > 0
      ? await db
          .select({
            id: materials.id,
            title: materials.title,
            storageKey: materials.storageKey,
          })
          .from(materials)
          .where(inArray(materials.lessonId, doomedLessonIds))
      : [];

  // Übrige Levels in den alten Bereichen? Dann nicht raten, sondern abbrechen.
  const handled = new Set([
    ...moving.map((course) => course.id),
    ...doomedCourseIds,
  ]);
  const oldSectionCourses = await db
    .select({ id: courses.id, title: courses.title, section: sections.slug })
    .from(courses)
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(inArray(sections.slug, removedSections));
  const leftover = oldSectionCourses.filter(
    (course) => !handled.has(course.id),
  );
  if (leftover.length > 0) {
    throw new Error(
      `Unerwartete Levels in Fiqh/Aqida/Test: ${leftover
        .map((course) => `${course.section}/${course.title}`)
        .join(", ")} – bitte erst in der Verwaltung klären.`,
    );
  }

  console.log("„Arabisch lesen“ → „Arabisch“");
  console.log("Nach „Wissen – ʿIlm“ verschieben:");
  for (const course of moving)
    console.log(`  - ${course.title} → Level „${course.to}“`);
  console.log("ENDGÜLTIG löschen:");
  for (const course of doomedCourses)
    console.log(`  - Level „${course.title}“ (Bereich ${course.section})`);
  for (const lesson of doomedLessons)
    console.log(`    · Lektion „${lesson.title}“`);
  for (const file of doomedFiles) console.log(`    · Datei „${file.title}“`);
  console.log("  - Bereiche Fiqh, Aqida (danach leer) und Test");
  console.log("Neu: Bereich „Exklusive Inhalte“ (noch ohne Level)");

  if (!execute) {
    console.log("\nNur angezeigt. Ausführen mit: … --ausfuehren");
    return;
  }

  const arabic = seedSection("arabisch-lesen");
  const wissen = seedSection("wissen");
  const exclusive = seedSection("exklusive-inhalte");

  await db.transaction(async (tx) => {
    await tx
      .update(sections)
      .set({ title: arabic.title, titleAr: arabic.titleAr, sortOrder: 0 })
      .where(eq(sections.slug, arabic.slug));
    for (const [index, section] of [wissen, exclusive].entries()) {
      await tx
        .insert(sections)
        .values({
          slug: section.slug,
          title: section.title,
          titleAr: section.titleAr,
          description: section.description,
          sortOrder: index + 1,
        })
        .onConflictDoNothing({ target: sections.slug });
    }
    const [wissenRow] = await tx
      .select({ id: sections.id })
      .from(sections)
      .where(eq(sections.slug, wissen.slug));
    if (!wissenRow) throw new Error("Bereich „Wissen“ fehlt.");

    // Levels verschieben (Titel/Beschreibung aus den Startdaten)
    for (const course of moving) {
      const target = wissen.courses.find((entry) => entry.slug === course.to);
      if (!target) throw new Error(`Startdaten ohne Level „${course.to}“.`);
      await tx
        .update(courses)
        .set({
          sectionId: wissenRow.id,
          slug: target.slug,
          title: target.title,
          description: target.description,
          sortOrder: wissen.courses.indexOf(target),
        })
        .where(eq(courses.id, course.id));
    }

    // Beiträge der alten Bereiche → „Wissen“ (im Bereich „Test“ gibt es keine;
    // falls doch, verhindert ON DELETE RESTRICT das Löschen unten)
    const oldIds = (
      await tx
        .select({ id: sections.id })
        .from(sections)
        .where(inArray(sections.slug, ["fiqh", "aqida"]))
    ).map((row) => row.id);
    if (oldIds.length > 0) {
      await tx
        .update(posts)
        .set({ sectionId: wissenRow.id })
        .where(inArray(posts.sectionId, oldIds));
    }

    // Löschen: erst alles mit ON DELETE RESTRICT, dann Lektionen, Levels,
    // Bereiche (Fortschritt, Notizen, Lehrer-Zuordnungen gehen per CASCADE mit)
    if (doomedLessonIds.length > 0) {
      await tx
        .delete(materials)
        .where(inArray(materials.lessonId, doomedLessonIds));
      await tx
        .delete(flashcards)
        .where(inArray(flashcards.lessonId, doomedLessonIds));
      await tx
        .delete(exercises)
        .where(inArray(exercises.lessonId, doomedLessonIds));
      await tx
        .delete(quizzes)
        .where(inArray(quizzes.lessonId, doomedLessonIds));
      await tx.delete(lessons).where(inArray(lessons.id, doomedLessonIds));
    }
    if (doomedCourseIds.length > 0) {
      await tx.delete(courses).where(inArray(courses.id, doomedCourseIds));
    }
    await tx.delete(sections).where(inArray(sections.slug, removedSections));
  });
  console.log("✓ Bereiche umgebaut.");

  // Dateien erst nach der Transaktion aus dem Speicher löschen (sonst wären sie
  // bei einem Fehler weg, obwohl die Einträge noch da sind).
  for (const file of doomedFiles) {
    await deleteObject(file.storageKey);
  }
  if (doomedFiles.length > 0) {
    console.log(`✓ ${doomedFiles.length} Datei(en) aus dem Speicher gelöscht.`);
  }

  const result = await seedContent();
  console.log(
    `✓ Startdaten: ${result.created.sections} Bereiche, ${result.created.lessons} Lektionen neu.`,
  );
  if (!(await sectionId("wissen"))) throw new Error("„Wissen“ fehlt danach.");
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(
      `✗ ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  },
);
