// EINMALIG für bestehende Datenbanken (lokal): „Ähnliche Laute unterscheiden“
// (Level 1) bekommt EINE Hör-Übung mit Gruppen statt fünf einzelner
// (26.11.2026) und den Hinweis auf die Makhārij in Lektion 1.
//
// - LÖSCHT die fünf alten Übungen „Hören: س oder ص?“ … „Hören: ه, ح, خ oder ع?“
//   (nur diese, nur in dieser Lektion; Fortschritt hängt an der Lektion, nicht
//   an Übungen)
// - ruft danach die Startdaten auf: neue Übung „Hören: ähnliche Laute“, neuer
//   Lektionstext (nur, wenn der alte Starttext unverändert ist)
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/lesson6-one-exercise.ts
//       zeigt nur, was passieren würde
//   … scripts/lesson6-one-exercise.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen es aus den Startdaten).
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db";
import { courses, exercises, lessons, sections } from "@/server/db/schema";
import { seedContent } from "@/server/seed/seed-content";

const lessonSlug = "aehnliche-laute";
const oldTitles = [
  "Hören: س oder ص?",
  "Hören: ت oder ط?",
  "Hören: د, ض, ذ oder ظ?",
  "Hören: ك oder ق?",
  "Hören: ه, ح, خ oder ع?",
];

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
  console.log(`Alte Übungen zum LÖSCHEN (${old.length}):`);
  for (const exercise of old) console.log(`  - ${exercise.title}`);
  console.log("Neu (aus den Startdaten): Hören: ähnliche Laute");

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
