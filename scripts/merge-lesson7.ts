// EINMALIG für bestehende Datenbanken (lokal): „Lesetraining: kurze Vokale“
// (Level 1) geht in „Die kurzen Vokale (Harakat)“ auf (28.11.2026).
//
// - hängt die vier Wort-Tafeln („getrennt und zusammen“, „Wörter mit Fatha/
//   Kasra/Ḍamma“) an „Die kurzen Vokale“ (Reihenfolge wie in den Startdaten)
// - LÖSCHT dort „Erste Wörter Silbe für Silbe“ und „Wörter mit allen drei
//   Vokalen“ (überschneiden sich mit den Wort-Tafeln)
// - LÖSCHT die Lektion „Lesetraining: kurze Vokale“ samt ihren übrigen Übungen
//   („Silben gemischt“) – Fortschritt, Notizen dazu per CASCADE mit; Lehrer-
//   Karten, Dateien und Beiträge werden vorher umgehängt
// - ruft zum Schluss die Startdaten auf (neuer Text von „Die kurzen Vokale“)
//
// Aufruf im Projektordner (VOR `pnpm db:seed`):
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/merge-lesson7.ts
//       zeigt nur, was passieren würde
//   … scripts/merge-lesson7.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen die Startdaten direkt).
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
  quizzes,
  sections,
} from "@/server/db/schema";
import { alphabetLessons } from "@/server/seed/arabic/alphabet";
import { shortVowelWordGrids } from "@/server/seed/arabic/reading-practice";
import { seedContent } from "@/server/seed/seed-content";

const oldSlug = "lesetraining-kurze-vokale";
const targetSlug = "kurze-vokale";
const movedTitles = shortVowelWordGrids.map((e) => e.title);
const removedTitles = [
  "Erste Wörter Silbe für Silbe",
  "Wörter mit allen drei Vokalen",
];

async function findLesson(slug: string) {
  const [lesson] = await db
    .select({ id: lessons.id, title: lessons.title })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .innerJoin(sections, eq(courses.sectionId, sections.id))
    .where(
      and(
        eq(sections.slug, "arabisch-lesen"),
        eq(courses.slug, "das-arabische-alphabet"),
        eq(lessons.slug, slug),
      ),
    );
  return lesson;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Nur für die lokale Entwicklung gedacht.");
  }
  const execute = process.argv.includes("--ausfuehren");
  const order = (
    alphabetLessons.find((l) => l.slug === targetSlug)?.exercises ?? []
  ).map((e) => e.title);

  const old = await findLesson(oldSlug);
  const target = await findLesson(targetSlug);
  if (!old) {
    console.log(
      "„Lesetraining: kurze Vokale“ gibt es hier nicht – nichts zu tun.",
    );
    return;
  }
  if (!target)
    throw new Error("„Die kurzen Vokale“ fehlt – zuerst `pnpm db:seed`.");

  const oldExercises = await db
    .select({ id: exercises.id, title: exercises.title })
    .from(exercises)
    .where(eq(exercises.lessonId, old.id));
  const moving = oldExercises.filter((e) => movedTitles.includes(e.title));
  const dropping = oldExercises.filter((e) => !movedTitles.includes(e.title));
  const overlapping = await db
    .select({ id: exercises.id, title: exercises.title })
    .from(exercises)
    .where(
      and(
        eq(exercises.lessonId, target.id),
        inArray(exercises.title, removedTitles),
      ),
    );
  const countOf = async (
    table:
      | typeof flashcards
      | typeof materials
      | typeof posts
      | typeof lessonProgress
      | typeof lessonNotes
      | typeof quizzes,
  ) =>
    (
      await db
        .select({ n: count() })
        .from(table)
        .where(eq(table.lessonId, old.id))
    )[0]!.n;
  const quizCount = await countOf(quizzes);

  console.log(`Umhängen nach „Die kurzen Vokale“ (${moving.length}):`);
  for (const e of moving) console.log(`  → ${e.title}`);
  console.log(`LÖSCHEN in „Die kurzen Vokale“ (${overlapping.length}):`);
  for (const e of overlapping) console.log(`  - ${e.title}`);
  console.log(
    `LÖSCHEN: Lektion „${old.title}“ mit ${dropping.length} Übung(en): ${dropping.map((e) => e.title).join(", ") || "–"}`,
  );
  console.log(
    `  dabei weg: Fortschritt ${await countOf(lessonProgress)}, Notizen ${await countOf(lessonNotes)}, Quiz ${quizCount}`,
  );
  console.log(
    `  umgehängt: Lehrer-Karten ${await countOf(flashcards)}, Dateien ${await countOf(materials)}, Beiträge ${await countOf(posts)}`,
  );

  if (!execute) {
    console.log("\nNur angezeigt. Ausführen mit: … --ausfuehren");
    return;
  }
  if (quizCount > 0) {
    throw new Error("Die Lektion hat ein Quiz – bitte von Hand prüfen.");
  }

  await db.transaction(async (tx) => {
    if (overlapping.length > 0) {
      await tx.delete(exercises).where(
        inArray(
          exercises.id,
          overlapping.map((e) => e.id),
        ),
      );
    }
    if (moving.length > 0) {
      await tx
        .update(exercises)
        .set({ lessonId: target.id })
        .where(
          inArray(
            exercises.id,
            moving.map((e) => e.id),
          ),
        );
    }
    for (const table of [flashcards, materials, posts] as const) {
      await tx
        .update(table)
        .set({ lessonId: target.id })
        .where(eq(table.lessonId, old.id));
    }
    // Reihenfolge wie in den Startdaten, Unbekannte ans Ende.
    const all = await tx
      .select({ id: exercises.id, title: exercises.title })
      .from(exercises)
      .where(eq(exercises.lessonId, target.id));
    const rank = (title: string) => {
      const index = order.indexOf(title);
      return index === -1 ? order.length : index;
    };
    const sorted = [...all].sort((a, b) => rank(a.title) - rank(b.title));
    for (const [index, e] of sorted.entries()) {
      await tx
        .update(exercises)
        .set({ sortOrder: index })
        .where(eq(exercises.id, e.id));
    }
    if (dropping.length > 0) {
      await tx.delete(exercises).where(
        inArray(
          exercises.id,
          dropping.map((e) => e.id),
        ),
      );
    }
    await tx.delete(lessons).where(eq(lessons.id, old.id));
  });

  const result = await seedContent();
  console.log(
    `✓ Zusammengelegt, Lektion gelöscht, ${result.updatedLessons} Text(e) erneuert.`,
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
