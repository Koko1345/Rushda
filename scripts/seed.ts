// Legt Startdaten an (Bereiche, Beispielkurse, Lektionen) – siehe src/server/seed/data.ts.
// Aufruf im Projektordner:  pnpm db:seed
// Kann mehrfach laufen; Vorhandenes wird nicht überschrieben (Ausnahme: unveränderte
// Starttexte, für die es eine neue Fassung gibt – siehe `previousContent`).
import { seedContent } from "@/server/seed/seed-content";

seedContent()
  .then(({ created, skipped, updatedLessons, reorderedCourses }) => {
    console.log("✓ Startdaten angelegt.");
    console.log(
      `  neu:          ${created.sections} Bereiche, ${created.courses} Kurse, ${created.lessons} Lektionen, ${created.exercises} Übungen, ${created.quizzes} Quizze`,
    );
    console.log(
      `  schon da:     ${skipped.sections} Bereiche, ${skipped.courses} Kurse, ${skipped.lessons} Lektionen, ${skipped.exercises} Übungen, ${skipped.quizzes} Quizze`,
    );
    if (updatedLessons > 0) {
      console.log(
        `  aktualisiert: ${updatedLessons} Lektionen (unveränderte Starttexte)`,
      );
    }
    if (reorderedCourses > 0) {
      console.log(
        `  neu sortiert: ${reorderedCourses} Kurse (neue Lektionen eingefügt)`,
      );
    }
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error(
      `✗ ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  });
