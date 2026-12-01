// EINMALIG für bestehende Datenbanken (lokal): Die Lektion „Die Harakat an den
// Buchstaben“ (Level 1, früher Lektion 6) geht in „Die kurzen Vokale“ auf
// (25.11.2026). Danach hat Level 1 neun statt zehn Lektionen.
//
// - hängt Übungen, Lehrer-Karten, Dateien und Beiträge der alten Lektion an
//   „Die kurzen Vokale“ (Reihenfolge der Übungen wie in den Startdaten)
// - übernimmt Notizen (nur wenn der Nutzer zu „Die kurzen Vokale“ noch keine hat)
// - erneuert Titel, Lernziel, Kurzbeschreibung und Quizfragen von „Die kurzen
//   Vokale“ – nur, wenn sie noch dem alten Starttext entsprechen
// - LÖSCHT danach die alte Lektion samt ihrem Quiz. Mit gelöscht werden
//   (per CASCADE): Fortschritt und Quiz-Ergebnisse zu dieser Lektion sowie
//   Notizen, die nicht übernommen werden konnten.
// - ruft zum Schluss die Startdaten auf (neuer Lektionstext)
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/merge-harakat-lessons.ts
//       zeigt nur, was passieren würde
//   … scripts/merge-harakat-lessons.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen die Startdaten direkt).
import { and, count, eq, inArray, notInArray } from "drizzle-orm";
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
import { alphabetLessons } from "@/server/seed/arabic/alphabet";
import { lessonGoals } from "@/server/seed/lesson-goals";
import { lessonSummaries } from "@/server/seed/lesson-summaries";
import { seedContent } from "@/server/seed/seed-content";
import { quizInputSchema } from "@/shared/schemas/quizzes";

const oldSlug = "harakat-an-den-buchstaben";
const targetSlug = "kurze-vokale";
const key = `arabisch-lesen/das-arabische-alphabet/${targetSlug}`;

// So stand es bisher in den Startdaten – nur diese Werte werden ersetzt.
const previous = {
  title: "Die kurzen Vokale (Harakat): Einführung",
  goal: "Ich weiß, wie Fatḥa, Kasra und Ḍamma aussehen und wie sie klingen.",
  summary: "Was Fatḥa, Kasra und Ḍamma sind und wie sie klingen.",
  quizIds: ["kasra", "fatha", "damma", "lesen-du"],
};

async function findLesson(slug: string) {
  const [lesson] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      goal: lessons.goal,
      summary: lessons.summary,
    })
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
  const seed = alphabetLessons.find((lesson) => lesson.slug === targetSlug);
  if (!seed?.quiz) throw new Error("Startdaten ohne „Die kurzen Vokale“.");
  const exerciseOrder = (seed.exercises ?? []).map((e) => e.title);

  const old = await findLesson(oldSlug);
  const target = await findLesson(targetSlug);
  if (!old) {
    console.log("Die alte Lektion gibt es hier nicht mehr – nichts zu tun.");
    return;
  }
  if (!target) {
    throw new Error("„Die kurzen Vokale“ fehlt – zuerst `pnpm db:seed`.");
  }

  const [oldQuiz] = await db
    .select({ id: quizzes.id })
    .from(quizzes)
    .where(eq(quizzes.lessonId, old.id));
  const [targetQuiz] = await db
    .select({ id: quizzes.id, questions: quizzes.questions })
    .from(quizzes)
    .where(eq(quizzes.lessonId, target.id));
  const movedExercises = await db
    .select({ id: exercises.id, title: exercises.title })
    .from(exercises)
    .where(eq(exercises.lessonId, old.id));
  const countOf = async (
    table: typeof flashcards | typeof materials | typeof posts,
  ) =>
    (
      await db
        .select({ n: count() })
        .from(table)
        .where(eq(table.lessonId, old.id))
    )[0]!.n;
  const [cards, files, postCount] = [
    await countOf(flashcards),
    await countOf(materials),
    await countOf(posts),
  ];
  const targetNoteUsers = db
    .select({ userId: lessonNotes.userId })
    .from(lessonNotes)
    .where(eq(lessonNotes.lessonId, target.id));
  const [movableNotes] = await db
    .select({ n: count() })
    .from(lessonNotes)
    .where(
      and(
        eq(lessonNotes.lessonId, old.id),
        notInArray(lessonNotes.userId, targetNoteUsers),
      ),
    );
  const [allNotes] = await db
    .select({ n: count() })
    .from(lessonNotes)
    .where(eq(lessonNotes.lessonId, old.id));
  const [progress] = await db
    .select({ n: count() })
    .from(lessonProgress)
    .where(eq(lessonProgress.lessonId, old.id));
  const [attempts] = oldQuiz
    ? await db
        .select({ n: count() })
        .from(quizAttempts)
        .where(eq(quizAttempts.quizId, oldQuiz.id))
    : [{ n: 0 }];

  const quizIsOld =
    targetQuiz !== undefined &&
    targetQuiz.questions.map((q) => q.id).join() === previous.quizIds.join();
  const titleIsOld = target.title === previous.title;
  const goalIsOld = target.goal === previous.goal || target.goal === "";
  const summaryIsOld =
    target.summary === previous.summary || target.summary === "";

  console.log(`Übungen umhängen (${movedExercises.length}):`);
  for (const exercise of movedExercises) console.log(`  → ${exercise.title}`);
  console.log(`Lehrer-Karten umhängen: ${cards}`);
  console.log(`Dateien umhängen: ${files}`);
  console.log(`Beiträge umhängen: ${postCount}`);
  console.log(`Notizen übernehmen: ${movableNotes!.n} von ${allNotes!.n}`);
  console.log(
    `Titel: ${titleIsOld ? `→ „${seed.title}“` : "bleibt (geändert)"}`,
  );
  console.log(`Lernziel: ${goalIsOld ? "→ neu" : "bleibt (geändert)"}`);
  console.log(
    `Kurzbeschreibung: ${summaryIsOld ? "→ neu" : "bleibt (geändert)"}`,
  );
  console.log(
    `Quiz: ${quizIsOld ? `→ ${seed.quiz.questions.length} Fragen` : "bleibt (geändert oder fehlt)"}`,
  );
  console.log(
    `LÖSCHEN: Lektion „${old.title}“, ihr Quiz (${oldQuiz ? 1 : 0}), ` +
      `Fortschritt (${progress!.n}), Quiz-Ergebnisse (${attempts!.n}), ` +
      `nicht übernehmbare Notizen (${allNotes!.n - movableNotes!.n})`,
  );

  if (!execute) {
    console.log("\nNur angezeigt. Ausführen mit: … --ausfuehren");
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(exercises)
      .set({ lessonId: target.id })
      .where(eq(exercises.lessonId, old.id));
    await tx
      .update(flashcards)
      .set({ lessonId: target.id })
      .where(eq(flashcards.lessonId, old.id));
    await tx
      .update(materials)
      .set({ lessonId: target.id })
      .where(eq(materials.lessonId, old.id));
    await tx
      .update(posts)
      .set({ lessonId: target.id })
      .where(eq(posts.lessonId, old.id));
    await tx
      .update(lessonNotes)
      .set({ lessonId: target.id })
      .where(
        and(
          eq(lessonNotes.lessonId, old.id),
          notInArray(
            lessonNotes.userId,
            tx
              .select({ userId: lessonNotes.userId })
              .from(lessonNotes)
              .where(eq(lessonNotes.lessonId, target.id)),
          ),
        ),
      );
    // Reihenfolge der Übungen wie in den Startdaten, Unbekannte ans Ende.
    const all = await tx
      .select({ id: exercises.id, title: exercises.title })
      .from(exercises)
      .where(eq(exercises.lessonId, target.id));
    const rank = (title: string) => {
      const index = exerciseOrder.indexOf(title);
      return index === -1 ? exerciseOrder.length : index;
    };
    const sorted = [...all].sort((a, b) => rank(a.title) - rank(b.title));
    for (const [index, exercise] of sorted.entries()) {
      await tx
        .update(exercises)
        .set({ sortOrder: index })
        .where(eq(exercises.id, exercise.id));
    }
    if (quizIsOld && targetQuiz) {
      await tx
        .update(quizzes)
        .set(quizInputSchema.parse(seed.quiz))
        .where(eq(quizzes.id, targetQuiz.id));
    }
    await tx
      .update(lessons)
      .set({
        ...(titleIsOld ? { title: seed.title } : {}),
        ...(goalIsOld ? { goal: lessonGoals[key] ?? "" } : {}),
        ...(summaryIsOld ? { summary: lessonSummaries[key] ?? "" } : {}),
      })
      .where(eq(lessons.id, target.id));
    if (oldQuiz) await tx.delete(quizzes).where(eq(quizzes.id, oldQuiz.id));
    await tx.delete(lessons).where(inArray(lessons.id, [old.id]));
  });

  const result = await seedContent();
  console.log(
    `✓ Zusammengelegt, alte Lektion gelöscht, ${result.updatedLessons} Text(e) erneuert.`,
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
