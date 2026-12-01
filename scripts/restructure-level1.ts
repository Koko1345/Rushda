// EINMALIG für bestehende Datenbanken (lokal): stellt Level 1 von „Arabisch
// lesen“ auf die neue Reihenfolge um (November 2026). Die Startdaten löschen
// bewusst nie etwas – deshalb dieses Skript:
//
// - löscht die 7 früheren Buchstaben-Lektionen („Alif, Bā, Tā, Thā“ …
//   „Mīm, Nūn, Hā, Wāw, Yā“) samt Übungen, Quiz, Quiz-Ergebnissen,
//   Lehrer-Karteikarten, Fortschritt und Notizen. Aufnahmen bleiben (sie hängen
//   an keiner Lektion). Hat eine Lektion Dateien, bricht es ab.
// - nimmt aus „Die kurzen Vokale“ die Übungen, die jetzt in „Die Harakat an
//   den Buchstaben“ stehen, und das alte Quiz (die Einführung bekommt ein neues)
// - ruft danach die Startdaten auf: neue Lektionen, neue Titel, Reihenfolge.
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/restructure-level1.ts
//       zeigt nur, was passieren würde
//   … scripts/restructure-level1.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (dort gab es diese Lektionen nie).
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "@/server/db";
import {
  courses,
  exercises,
  flashcards,
  lessons,
  materials,
  quizzes,
  sections,
} from "@/server/db/schema";
import { alphabetLessons } from "@/server/seed/arabic/alphabet";
import { seedContent } from "@/server/seed/seed-content";

const removedSlugs = [
  "alif-ba-ta-tha",
  "dschim-ha-cha",
  "dal-dhal-ra-zay",
  "sin-schin-sad-dad",
  "ta-za-ain-ghain",
  "fa-qaf-kaf-lam",
  "mim-nun-ha-waw-ya",
];

/** Übungen, die in „Die kurzen Vokale“ bleiben (alles andere ist umgezogen). */
const keptVowelExercises = (
  alphabetLessons.find((lesson) => lesson.slug === "kurze-vokale")?.exercises ??
  []
).map((exercise) => exercise.title);

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Nur für die lokale Entwicklung gedacht.");
  }
  const execute = process.argv.includes("--ausfuehren");

  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(
      and(
        eq(sections.slug, "arabisch-lesen"),
        eq(courses.slug, "das-arabische-alphabet"),
      ),
    );
  if (!course) {
    console.log("Level 1 gibt es in dieser Datenbank nicht – nichts zu tun.");
    return;
  }

  const old = await db
    .select({ id: lessons.id, slug: lessons.slug, title: lessons.title })
    .from(lessons)
    .where(
      and(eq(lessons.courseId, course.id), inArray(lessons.slug, removedSlugs)),
    );
  const oldIds = old.map((lesson) => lesson.id);

  const [vowels] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(
      and(eq(lessons.courseId, course.id), eq(lessons.slug, "kurze-vokale")),
    );

  if (oldIds.length > 0) {
    const files = await db
      .select({ id: materials.id })
      .from(materials)
      .where(inArray(materials.lessonId, oldIds));
    if (files.length > 0) {
      throw new Error(
        `${files.length} Datei(en) hängen an den alten Lektionen. Bitte erst in der Verwaltung verschieben oder löschen.`,
      );
    }
  }

  const movedExercises = vowels
    ? await db
        .select({ id: exercises.id, title: exercises.title })
        .from(exercises)
        .where(
          and(
            eq(exercises.lessonId, vowels.id),
            notInArray(exercises.title, keptVowelExercises),
          ),
        )
    : [];

  console.log(`Lektionen zum Löschen (${old.length}):`);
  for (const lesson of old) console.log(`  - ${lesson.title}`);
  console.log(
    `Aus „Die kurzen Vokale“ entfernen: ${movedExercises.length} Übung(en)${
      vowels ? " und das alte Quiz" : ""
    }`,
  );
  for (const exercise of movedExercises) console.log(`  - ${exercise.title}`);

  if (!execute) {
    console.log("\nNur angezeigt. Ausführen mit: … --ausfuehren");
    return;
  }

  await db.transaction(async (tx) => {
    if (oldIds.length > 0) {
      // Erst alles mit ON DELETE RESTRICT, dann die Lektionen selbst
      // (Fortschritt und Notizen gehen per CASCADE mit, Beiträge verlieren
      // nur den Verweis).
      await tx.delete(flashcards).where(inArray(flashcards.lessonId, oldIds));
      await tx.delete(exercises).where(inArray(exercises.lessonId, oldIds));
      await tx.delete(quizzes).where(inArray(quizzes.lessonId, oldIds));
      await tx.delete(lessons).where(inArray(lessons.id, oldIds));
    }
    if (vowels) {
      if (movedExercises.length > 0) {
        await tx.delete(exercises).where(
          inArray(
            exercises.id,
            movedExercises.map((exercise) => exercise.id),
          ),
        );
      }
      await tx.delete(quizzes).where(eq(quizzes.lessonId, vowels.id));
    }
  });
  console.log("✓ Gelöscht.");

  const result = await seedContent();
  console.log(
    `✓ Startdaten: ${result.created.lessons} Lektionen und ${result.created.exercises} Übungen neu, ${result.updatedLessons} Texte/Titel erneuert, ${result.reorderedCourses} Kurs(e) neu sortiert.`,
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
