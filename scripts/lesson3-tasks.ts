// EINMALIG für bestehende Datenbanken (lokal): „Aufgaben zu den Buchstaben“
// (Level 1, Lektion 3) bekommt die neuen Aufgaben – vier mit je sieben
// Buchstaben (sehen und hören gemischt) und „Alle 28 Buchstaben“ (November 2026).
//
// - LÖSCHT die übrigen (alten) Übungen dieser Lektion (bisher 16: je Gruppe
//   „… erkennen“ und „Hören: …“, dazu „Wiederholung: die ersten sieben“).
//   Fortschritt, Quiz, Quiz-Ergebnisse und Aufnahmen bleiben.
// - ruft danach die Startdaten auf (legen die neuen Aufgaben und den neuen
//   Einleitungstext an)
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/lesson3-tasks.ts
//       zeigt nur, was passieren würde
//   … scripts/lesson3-tasks.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen die Aufgaben aus den Startdaten).
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "@/server/db";
import { courses, exercises, lessons, sections } from "@/server/db/schema";
import { alphabetLessons } from "@/server/seed/arabic/alphabet";
import { seedContent } from "@/server/seed/seed-content";

const lessonSlug = "aufgaben-zu-den-buchstaben";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Nur für die lokale Entwicklung gedacht.");
  }
  const execute = process.argv.includes("--ausfuehren");
  const newTitles = (
    alphabetLessons.find((lesson) => lesson.slug === lessonSlug)?.exercises ??
    []
  ).map((exercise) => exercise.title);
  if (newTitles.length === 0) throw new Error("Startdaten ohne Aufgaben.");

  const [lesson] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(
      and(
        eq(sections.slug, "arabisch-lesen"),
        eq(courses.slug, "das-arabische-alphabet"),
        eq(lessons.slug, lessonSlug),
      ),
    );
  if (!lesson) {
    console.log("Lektion 3 gibt es hier nicht – `pnpm db:seed` legt alles an.");
    return;
  }

  const old = await db
    .select({ id: exercises.id, title: exercises.title })
    .from(exercises)
    .where(
      and(
        eq(exercises.lessonId, lesson.id),
        notInArray(exercises.title, newTitles),
      ),
    );
  console.log(`Alte Aufgaben zum Löschen (${old.length}):`);
  for (const exercise of old) console.log(`  - ${exercise.title}`);
  console.log(`Neue Aufgaben (${newTitles.length}):`);
  for (const title of newTitles) console.log(`  + ${title}`);

  if (!execute) {
    console.log("\nNur angezeigt. Ausführen mit: … --ausfuehren");
    return;
  }
  if (old.length > 0) {
    await db.delete(exercises).where(
      inArray(
        exercises.id,
        old.map((exercise) => exercise.id),
      ),
    );
  }
  const result = await seedContent();
  // Reihenfolge wie in den Startdaten („Alle 28“ blieb stehen und stünde sonst vorn).
  for (const [index, title] of newTitles.entries()) {
    await db
      .update(exercises)
      .set({ sortOrder: index })
      .where(
        and(eq(exercises.lessonId, lesson.id), eq(exercises.title, title)),
      );
  }
  console.log(
    `✓ ${old.length} alte gelöscht, ${result.created.exercises} neue angelegt, ${result.updatedLessons} Text(e) erneuert.`,
  );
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
