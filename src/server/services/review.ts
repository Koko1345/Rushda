import "server-only";
import { and, asc, eq, inArray, like, sql } from "drizzle-orm";
import { canViewLesson } from "@/server/auth/content-access";
import { type CurrentUser, requireUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  courses,
  exercises,
  flashcardProgress,
  flashcards,
  lessonProgress,
  lessons,
  quizzes,
} from "@/server/db/schema";
import { NotFoundError, parseInput } from "@/server/errors";
import { recordLearningSteps } from "@/server/services/activity";
import { getAssignedCourseIds } from "@/server/services/catalog";
import { toViewerExercises } from "@/server/services/exercise-content";
import { signedPronunciationUrls } from "@/server/services/pronunciation-urls";
import { parseStoredQuestions } from "@/server/services/quiz-content";
import {
  berlinDay,
  buildSession,
  type Card,
  cardKeys,
  type CardProgress,
  cardsFromExercises,
  isArabicFront,
  nextReview,
} from "@/shared/flashcards";
import { pronunciationKey } from "@/shared/harakat";
import {
  reviewInputSchema,
  type ReviewSession,
} from "@/shared/schemas/flashcards";

// Wiederholung mit Karteikarten. Welche Karten jemand hat, ergibt sich aus
// seinem Lernen – nie aus einer Eingabe:
// - aus ABGESCHLOSSENEN Lektionen (die er noch sehen darf): Buchstaben,
//   Silben, Wörter der Übungen und die Karten der Lehrer
// - aus falsch beantworteten Quizfragen (addQuizMistakes)
// Nur der eigene Lernstand – die Nutzer-ID kommt immer aus der Session.

const cardNotFound = "Diese Karte gibt es nicht (mehr).";

/** Alle Karten, die der Nutzer gerade haben kann. */
async function availableCards(user: CurrentUser): Promise<Card[]> {
  const assigned = await getAssignedCourseIds(user);
  const completed = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      published: lessons.published,
      freePreview: lessons.freePreview,
      course: { id: courses.id, published: courses.published },
    })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessonProgress.lessonId, lessons.id))
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(eq(lessonProgress.userId, user.id))
    .orderBy(asc(lessonProgress.completedAt));
  const visible = completed.filter((lesson) =>
    canViewLesson(user, lesson.course, lesson, assigned),
  );
  const lessonIds = visible.map((lesson) => lesson.id);
  const titleOf = new Map(visible.map((lesson) => [lesson.id, lesson.title]));

  const [exerciseRows, teacherRows, quizKeys] = await Promise.all([
    lessonIds.length === 0
      ? []
      : db
          .select({
            id: exercises.id,
            lessonId: exercises.lessonId,
            title: exercises.title,
            type: exercises.type,
            data: exercises.data,
          })
          .from(exercises)
          .where(inArray(exercises.lessonId, lessonIds))
          .orderBy(asc(exercises.sortOrder)),
    lessonIds.length === 0
      ? []
      : db
          .select({
            id: flashcards.id,
            lessonId: flashcards.lessonId,
            front: flashcards.front,
            back: flashcards.back,
            audioText: flashcards.audioText,
          })
          .from(flashcards)
          .where(inArray(flashcards.lessonId, lessonIds))
          .orderBy(asc(flashcards.sortOrder)),
    db
      .select({ key: flashcardProgress.cardKey })
      .from(flashcardProgress)
      .where(
        and(
          eq(flashcardProgress.userId, user.id),
          like(flashcardProgress.cardKey, "quiz:%"),
        ),
      ),
  ]);

  const cards: Card[] = [];
  // In der Reihenfolge, in der die Lektionen abgeschlossen wurden.
  for (const lessonId of lessonIds) {
    const title = titleOf.get(lessonId)!;
    cards.push(
      ...cardsFromExercises(
        toViewerExercises(exerciseRows.filter((e) => e.lessonId === lessonId)),
        title,
      ),
      ...teacherRows
        .filter((card) => card.lessonId === lessonId)
        .map((card) => ({
          key: cardKeys.teacher(card.id),
          source: "teacher" as const,
          front: card.front,
          back: card.back,
          audioText: card.audioText,
          lessonTitle: title,
        })),
    );
  }
  cards.push(
    ...(await quizCards(
      user,
      quizKeys.map((row) => row.key),
      assigned,
    )),
  );
  return cards;
}

/** Karten aus falsch beantworteten Quizfragen (nur aus sichtbaren Lektionen). */
async function quizCards(
  user: CurrentUser,
  keys: string[],
  assigned: ReadonlySet<string>,
): Promise<Card[]> {
  const wanted = keys.flatMap((key) => {
    const rest = key.slice("quiz:".length);
    const colon = rest.indexOf(":");
    return colon === -1
      ? []
      : [
          {
            key,
            quizId: rest.slice(0, colon),
            questionId: rest.slice(colon + 1),
          },
        ];
  });
  const quizIds = [...new Set(wanted.map((entry) => entry.quizId))].filter(
    (id) => /^[0-9a-f-]{36}$/i.test(id),
  );
  if (quizIds.length === 0) return [];
  const rows = await db
    .select({
      id: quizzes.id,
      questions: quizzes.questions,
      lesson: {
        id: lessons.id,
        title: lessons.title,
        published: lessons.published,
        freePreview: lessons.freePreview,
      },
      course: { id: courses.id, published: courses.published },
    })
    .from(quizzes)
    .innerJoin(lessons, eq(quizzes.lessonId, lessons.id))
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(inArray(quizzes.id, quizIds));
  const cards: Card[] = [];
  for (const entry of wanted) {
    const quiz = rows.find((row) => row.id === entry.quizId);
    if (!quiz || !canViewLesson(user, quiz.course, quiz.lesson, assigned)) {
      continue;
    }
    const question = parseStoredQuestions(quiz.id, quiz.questions).find(
      (q) => q.id === entry.questionId,
    );
    const correct = question?.options.find(
      (option) => option.id === question.correctOptionId,
    );
    if (!question || !correct) continue; // Frage inzwischen geändert/gelöscht
    cards.push({
      key: entry.key,
      source: "quiz",
      front: question.prompt,
      back: question.explanation
        ? `${correct.text} – ${question.explanation}`
        : correct.text,
      audioText: null,
      lessonTitle: quiz.lesson.title,
    });
  }
  return cards;
}

async function progressOf(userId: string) {
  const rows = await db
    .select({
      cardKey: flashcardProgress.cardKey,
      box: flashcardProgress.box,
      dueOn: flashcardProgress.dueOn,
      firstReviewedOn: flashcardProgress.firstReviewedOn,
    })
    .from(flashcardProgress)
    .where(eq(flashcardProgress.userId, userId));
  return new Map<string, CardProgress>(
    rows.map(({ cardKey, ...state }) => [cardKey, state]),
  );
}

/**
 * Nur die Zahlen für heute (Startseite): fällige und neue Karten. Ohne
 * Aussprache-URLs – das Signieren sparen wir uns, wenn keine Karte gezeigt wird.
 */
export async function getReviewCounts(
  actor: CurrentUser | null,
  now = new Date(),
): Promise<{ dueCount: number; newCount: number }> {
  const user = requireUser(actor);
  const cards = await availableCards(user);
  const progress = await progressOf(user.id);
  const { dueCount, newCount } = buildSession(cards, progress, berlinDay(now));
  return { dueCount, newCount };
}

/** Die heutige Sitzung: fällige Karten, dann neue – mit Aussprache. */
export async function getReviewSession(
  actor: CurrentUser | null,
  now = new Date(),
): Promise<ReviewSession> {
  const user = requireUser(actor);
  const cards = await availableCards(user);
  const progress = await progressOf(user.id);
  const { session, dueCount, newCount } = buildSession(
    cards,
    progress,
    berlinDay(now),
  );
  const audio = await signedPronunciationUrls(
    session.flatMap((card) => (card.audioText ? [card.audioText] : [])),
  );
  return {
    cards: session.map((card) => ({
      key: card.key,
      source: card.source,
      front: card.front,
      back: card.back,
      frontArabic: isArabicFront(card),
      audioUrl: card.audioText
        ? (audio[pronunciationKey(card.audioText)] ?? null)
        : null,
      lessonTitle: card.lessonTitle,
    })),
    dueCount,
    newCount,
    totalCards: new Set(cards.map((card) => card.key)).size,
  };
}

/** Eine Karte bewerten: nächstes Fach und Termin speichern, Lernschritt zählen. */
export async function reviewCard(
  actor: CurrentUser | null,
  input: unknown,
  now = new Date(),
) {
  const user = requireUser(actor);
  const { cardKey, rating } = parseInput(reviewInputSchema, input);
  const cards = await availableCards(user);
  if (!cards.some((card) => card.key === cardKey)) {
    throw new NotFoundError(cardNotFound);
  }
  const today = berlinDay(now);
  const [current] = await db
    .select({ box: flashcardProgress.box })
    .from(flashcardProgress)
    .where(
      and(
        eq(flashcardProgress.userId, user.id),
        eq(flashcardProgress.cardKey, cardKey),
      ),
    );
  const next = nextReview(current?.box ?? 0, rating, today);
  await db
    .insert(flashcardProgress)
    .values({
      userId: user.id,
      cardKey,
      box: next.box,
      dueOn: next.dueOn,
      reviewCount: 1,
      firstReviewedOn: today,
      lastReviewedAt: now,
    })
    .onConflictDoUpdate({
      target: [flashcardProgress.userId, flashcardProgress.cardKey],
      set: {
        box: next.box,
        dueOn: next.dueOn,
        reviewCount: sql`${flashcardProgress.reviewCount} + 1`,
        lastReviewedAt: now,
      },
    });
  await recordLearningSteps(user.id, 1, now);
  return next;
}

/**
 * Falsch beantwortete Quizfragen werden Karten – sofort fällig (Fach 1).
 * Aufgerufen nach einer Quiz-Abgabe; Fehler hier dürfen die Abgabe nicht
 * kaputt machen.
 */
export async function addQuizMistakes(
  userId: string,
  quizId: string,
  wrongQuestionIds: readonly string[],
  now = new Date(),
) {
  if (wrongQuestionIds.length === 0) return;
  const today = berlinDay(now);
  try {
    await db
      .insert(flashcardProgress)
      .values(
        wrongQuestionIds.map((questionId) => ({
          userId,
          cardKey: cardKeys.quiz(quizId, questionId),
          box: 1,
          dueOn: today,
          reviewCount: 0,
          firstReviewedOn: today,
          lastReviewedAt: now,
        })),
      )
      .onConflictDoUpdate({
        target: [flashcardProgress.userId, flashcardProgress.cardKey],
        set: { box: 1, dueOn: today },
      });
  } catch (error) {
    console.error(
      "Quizfehler konnten nicht als Karten gespeichert werden",
      error,
    );
  }
}
