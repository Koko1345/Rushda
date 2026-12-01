// EINMALIG für bestehende Datenbanken (lokal): Am 28.11.2026 wurden aus
// Level 2 und Level 3 von „Lesen“ sieben Lektionen gestrichen:
//   Level 2: Geschlossene Silben, Shadda-Vertiefung, Doppellaute,
//            Hā als Pronomen, Tāʾ marbūṭa und Alif maqṣūra
//   Level 3: Die Schreibweise im Mushaf, Ḥurūf muqaṭṭaʿa
//
// - LÖSCHT diese Lektionen samt Übungen, Lehrer-Karten, Quiz und
//   Quiz-Ergebnissen; Fortschritt und Notizen dazu gehen per CASCADE mit,
//   Beiträge verlieren nur den Verweis auf die Lektion (SET NULL).
// - Aufnahmen der Aussprache-Bibliothek bleiben.
// - Hat eine Lektion Dateien (Materialien), bricht das Skript ab: Die liegen
//   im Speicher und sollen nicht unbemerkt verschwinden.
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/remove-level2-3-lessons.ts
//       zeigt nur, was passieren würde
//   … scripts/remove-level2-3-lessons.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen es aus den Startdaten).
import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db";
import {
  courses,
  exercises,
  flashcards,
  lessonNotes,
  lessonProgress,
  lessons,
  materials,
  posts,
  quizAttempts,
  quizzes,
  sections,
} from "@/server/db/schema";

const removed: Record<string, string[]> = {
  "lesen-mit-allen-zeichen": [
    "geschlossene-silben",
    "shadda-vertiefung",
    "doppellaute",
    "ha-als-pronomen",
    "ta-marbuta-und-alif-maqsura",
  ],
  "vom-wort-zum-vers": ["zeichen-im-mushaf", "huruf-muqattaa"],
};

async function countWhere(
  table:
    | typeof exercises
    | typeof flashcards
    | typeof materials
    | typeof posts
    | typeof lessonProgress
    | typeof lessonNotes,
  lessonId: string,
) {
  const [row] = await db
    .select({ n: count() })
    .from(table)
    .where(eq(table.lessonId, lessonId));
  return row?.n ?? 0;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Nur für die lokale Entwicklung gedacht.");
  }
  const execute = process.argv.includes("--ausfuehren");

  const found: { id: string; title: string }[] = [];
  for (const [courseSlug, lessonSlugs] of Object.entries(removed)) {
    const rows = await db
      .select({ id: lessons.id, title: lessons.title })
      .from(lessons)
      .innerJoin(courses, eq(lessons.courseId, courses.id))
      .innerJoin(sections, eq(courses.sectionId, sections.id))
      .where(
        and(
          eq(sections.slug, "arabisch-lesen"),
          eq(courses.slug, courseSlug),
          inArray(lessons.slug, lessonSlugs),
        ),
      );
    found.push(...rows);
  }
  if (found.length === 0) {
    console.log("Keine der Lektionen gibt es hier – nichts zu tun.");
    return;
  }

  let withFiles = 0;
  console.log(`Lektionen zum LÖSCHEN (${found.length}):`);
  for (const lesson of found) {
    const [quiz] = await db
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(eq(quizzes.lessonId, lesson.id));
    const [attempts] = quiz
      ? await db
          .select({ n: count() })
          .from(quizAttempts)
          .where(eq(quizAttempts.quizId, quiz.id))
      : [{ n: 0 }];
    const files = await countWhere(materials, lesson.id);
    withFiles += files;
    console.log(
      `  - ${lesson.title}: ${await countWhere(exercises, lesson.id)} Übungen, ` +
        `${await countWhere(flashcards, lesson.id)} Karten, ` +
        `${quiz ? 1 : 0} Quiz (${attempts?.n ?? 0} Ergebnisse), ` +
        `${await countWhere(lessonProgress, lesson.id)}× abgeschlossen, ` +
        `${await countWhere(lessonNotes, lesson.id)} Notizen, ` +
        `${await countWhere(posts, lesson.id)} Beiträge (bleiben), ` +
        `${files} Dateien`,
    );
  }
  if (withFiles > 0) {
    throw new Error(
      "Mindestens eine Lektion hat Dateien – bitte erst in der Verwaltung verschieben oder löschen.",
    );
  }

  if (!execute) {
    console.log("\nNur angezeigt. Ausführen mit: … --ausfuehren");
    return;
  }
  const ids = found.map((lesson) => lesson.id);
  await db.transaction(async (tx) => {
    await tx.delete(exercises).where(inArray(exercises.lessonId, ids));
    await tx.delete(flashcards).where(inArray(flashcards.lessonId, ids));
    // Quiz-Ergebnisse gehen per CASCADE mit dem Quiz.
    await tx.delete(quizzes).where(inArray(quizzes.lessonId, ids));
    await tx.delete(lessons).where(inArray(lessons.id, ids));
  });
  console.log(`✓ ${ids.length} Lektionen gelöscht.`);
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
