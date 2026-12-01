// EINMALIG für bestehende Datenbanken (lokal): In „Die kurzen Vokale“ (Level 1,
// Lektion 5) werden die vier Aufgaben „Vokale: ا ب ت ث“ … „Vokale: ف ق ك ل م ن ه و ي“
// am 01.12.2026 zu EINER Aufgabe „Harakat lesen: alle Buchstaben“ (jeder
// Buchstabe einmal mit einer Ḥaraka).
//
// - LÖSCHT die vier alten Aufgaben (nur diese, nur in dieser Lektion;
//   Fortschritt hängt an der Lektion, nicht an Übungen)
// - ruft danach die Startdaten auf (legt die neue Aufgabe an) und stellt sie
//   direkt hinter die Lesetafel an zweite Stelle
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/lesson5-one-harakat-task.ts
//       zeigt nur, was passieren würde
//   … scripts/lesson5-one-harakat-task.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen es aus den Startdaten).
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db";
import { courses, exercises, lessons, sections } from "@/server/db/schema";
import { seedContent } from "@/server/seed/seed-content";

const lessonSlug = "kurze-vokale";
const oldTitles = [
  "Vokale: ا ب ت ث",
  "Vokale: ج ح خ د ذ ر ز",
  "Vokale: س ش ص ض ط ظ ع غ",
  "Vokale: ف ق ك ل م ن ه و ي",
];
const newTitle = "Harakat lesen: alle Buchstaben";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Nur für die lokale Entwicklung gedacht.");
  }
  const execute = process.argv.includes("--ausfuehren");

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
    console.log("Die Lektion gibt es hier nicht – `pnpm db:seed` legt sie an.");
    return;
  }

  const old = await db
    .select({ id: exercises.id, title: exercises.title })
    .from(exercises)
    .where(
      and(
        eq(exercises.lessonId, lesson.id),
        inArray(exercises.title, oldTitles),
      ),
    );
  console.log(`Alte Aufgaben zum LÖSCHEN (${old.length}):`);
  for (const exercise of old) console.log(`  - ${exercise.title}`);
  console.log(`Neu (aus den Startdaten, an 2. Stelle): ${newTitle}`);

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

  // Reihenfolge: Lesetafel zuerst, dann die neue Aufgabe, dann der Rest.
  const rows = await db
    .select({ id: exercises.id, title: exercises.title })
    .from(exercises)
    .where(eq(exercises.lessonId, lesson.id))
    .orderBy(asc(exercises.sortOrder));
  const fresh = rows.find((row) => row.title === newTitle);
  const ordered = fresh
    ? [rows[0]!, fresh, ...rows.slice(1).filter((row) => row !== fresh)]
    : rows;
  await db.transaction(async (tx) => {
    for (const [index, row] of ordered.entries()) {
      await tx
        .update(exercises)
        .set({ sortOrder: index })
        .where(eq(exercises.id, row.id));
    }
  });
  console.log(
    `✓ ${old.length} alte gelöscht, ${result.created.exercises} neue angelegt, Reihenfolge gesetzt.`,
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
