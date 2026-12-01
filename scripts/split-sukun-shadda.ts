// EINMALIG für bestehende Datenbanken (lokal): „Sukun und Shadda“ (Level 1)
// wird zu zwei Lektionen – „Das Sukūn“ (Slug sukun) und „Die Shadda“ (Slug
// shadda), 25.11.2026. VOR `pnpm db:seed` ausführen, sonst legt der Seed
// „Das Sukūn“ ein zweites Mal an.
//
// - Die bestehende Lektion wird „Das Sukūn“: neuer Slug (Adresse) und Titel;
//   Lernziel, Kurzbeschreibung und Quiz nur, wenn sie noch dem alten Starttext
//   entsprechen. Die Kennung bleibt – Fortschritt, Notizen, Quiz-Ergebnisse
//   bleiben an der Sukūn-Lektion.
// - ruft dann die Startdaten auf: neuer Sukūn-Text, neue Lektion „Die Shadda“
//   mit Übung und Quiz
// - LÖSCHT danach die Übung „Wörter mit Shadda“ in der Sukūn-Lektion – sie ist
//   dann eine Kopie der Übung in der neuen Shadda-Lektion. Sonst nichts.
//
// Aufruf im Projektordner:
//   pnpm exec tsx --conditions=react-server --env-file=.env scripts/split-sukun-shadda.ts
//       zeigt nur, was passieren würde
//   … scripts/split-sukun-shadda.ts --ausfuehren
//       führt es aus
// In Produktion nicht nötig (neue Datenbanken bekommen die Startdaten direkt).
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db";
import {
  courses,
  exercises,
  lessons,
  quizzes,
  sections,
} from "@/server/db/schema";
import { alphabetLessons } from "@/server/seed/arabic/alphabet";
import { lessonGoals } from "@/server/seed/lesson-goals";
import { lessonSummaries } from "@/server/seed/lesson-summaries";
import { seedContent } from "@/server/seed/seed-content";
import { quizInputSchema } from "@/shared/schemas/quizzes";

const oldSlug = "sukun-und-shadda";
const sukunSlug = "sukun";
const shaddaExercise = "Wörter mit Shadda";
const key = `arabisch-lesen/das-arabische-alphabet/${sukunSlug}`;

// So stand es bisher in den Startdaten – nur diese Werte werden ersetzt.
const previous = {
  title: "Sukun und Shadda",
  goal: "Ich kann Silben mit Sukūn und verdoppelte Buchstaben mit Shadda lesen.",
  summary:
    "Silben ohne Vokal (Sukūn) und verdoppelte Buchstaben (Shadda) lesen.",
  quizIds: ["sukun", "shadda", "min"],
};

async function findLesson(slug: string) {
  const [lesson] = await db
    .select({
      id: lessons.id,
      courseId: lessons.courseId,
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
  const seed = alphabetLessons.find((lesson) => lesson.slug === sukunSlug);
  if (!seed?.quiz) throw new Error("Startdaten ohne „Das Sukūn“.");

  const old = await findLesson(oldSlug);
  if (!old) {
    console.log("„Sukun und Shadda“ gibt es hier nicht mehr – nichts zu tun.");
    return;
  }
  if (await findLesson(sukunSlug)) {
    throw new Error(
      "„Das Sukūn“ gibt es schon (Seed vor dem Skript gelaufen?) – bitte von Hand prüfen.",
    );
  }

  const [quiz] = await db
    .select({ id: quizzes.id, questions: quizzes.questions })
    .from(quizzes)
    .where(eq(quizzes.lessonId, old.id));
  const quizIsOld =
    quiz !== undefined &&
    quiz.questions.map((q) => q.id).join() === previous.quizIds.join();
  const titleIsOld = old.title === previous.title;
  const goalIsOld = old.goal === previous.goal || old.goal === "";
  const summaryIsOld = old.summary === previous.summary || old.summary === "";

  console.log(`„${old.title}“ → Adresse …/${sukunSlug}`);
  console.log(
    `Titel: ${titleIsOld ? `→ „${seed.title}“` : "bleibt (geändert)"}`,
  );
  console.log(`Lernziel: ${goalIsOld ? "→ neu" : "bleibt (geändert)"}`);
  console.log(
    `Kurzbeschreibung: ${summaryIsOld ? "→ neu" : "bleibt (geändert)"}`,
  );
  console.log(
    `Quiz: ${quizIsOld ? `→ ${seed.quiz.questions.length} Sukūn-Fragen` : "bleibt (geändert oder fehlt)"}`,
  );
  console.log("Startdaten: neuer Sukūn-Text, neue Lektion „Die Shadda“");
  console.log(
    `LÖSCHEN: Übung „${shaddaExercise}“ in der Sukūn-Lektion (Kopie in „Die Shadda“)`,
  );

  if (!execute) {
    console.log("\nNur angezeigt. Ausführen mit: … --ausfuehren");
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(lessons)
      .set({
        slug: sukunSlug,
        ...(titleIsOld ? { title: seed.title } : {}),
        ...(goalIsOld ? { goal: lessonGoals[key] ?? "" } : {}),
        ...(summaryIsOld ? { summary: lessonSummaries[key] ?? "" } : {}),
      })
      .where(eq(lessons.id, old.id));
    if (quizIsOld && quiz) {
      await tx
        .update(quizzes)
        .set(quizInputSchema.parse(seed.quiz))
        .where(eq(quizzes.id, quiz.id));
    }
  });

  const result = await seedContent();
  const shadda = await findLesson("shadda");
  if (!shadda) throw new Error("Der Seed hat „Die Shadda“ nicht angelegt.");
  const deleted = await db
    .delete(exercises)
    .where(
      and(eq(exercises.lessonId, old.id), eq(exercises.title, shaddaExercise)),
    )
    .returning({ id: exercises.id });
  console.log(
    `✓ Geteilt: ${result.created.lessons} neue Lektion(en), ${result.updatedLessons} Text(e) erneuert, ${deleted.length} doppelte Übung gelöscht.`,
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
