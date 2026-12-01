// Karteikarten und Tagesziel: reine Logik (ohne Datenbank) – gut testbar.
//
// Verfahren: Leitner-System mit 5 Fächern. Jede richtige Antwort schiebt eine
// Karte ein Fach weiter (längerer Abstand), „Nochmal“ zurück in Fach 1.
// Doku/Idee: https://de.wikipedia.org/wiki/Lernkartei
// Tage zählen nach deutscher Zeit (Europe/Berlin) – „heute“ endet um Mitternacht
// in Deutschland, nicht um Mitternacht UTC.

import { arabicLetters } from "@/shared/arabic-letters";
import { containsArabic } from "@/shared/arabic";
import { pronunciationKey } from "@/shared/harakat";
import {
  readingCardWords,
  type ViewerExercise,
} from "@/shared/schemas/exercises";

export const reviewRatings = ["again", "hard", "good"] as const;
export type ReviewRating = (typeof reviewRatings)[number];

export const reviewRatingLabels: Record<ReviewRating, string> = {
  again: "Nochmal",
  hard: "Schwer",
  good: "Gewusst",
};

/** Abstand in Tagen je Fach (Fach 1 = 1 Tag … Fach 5 = 16 Tage). */
export const leitnerIntervals = [1, 2, 4, 8, 16] as const;
export const maxBox = leitnerIntervals.length;

/** Höchstens so viele NEUE Karten pro Tag. */
export const newCardsPerDay = 10;
/** Höchstens so viele Karten in einer Sitzung. */
export const sessionLimit = 60;

export const dailyGoalOptions = [5, 10, 20] as const;
export const defaultDailyGoal = 10;

// ── Tage (Europe/Berlin) ─────────────────────────────────────────────────

const berlinDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Kalendertag in Deutschland als „JJJJ-MM-TT“. */
export function berlinDay(date: Date): string {
  return berlinDate.format(date);
}

/** Tage zu einem „JJJJ-MM-TT“ addieren (rein kalendarisch, ohne Uhrzeit). */
export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const result = new Date(Date.UTC(year, month - 1, date + days));
  return result.toISOString().slice(0, 10);
}

// ── Leitner ──────────────────────────────────────────────────────────────

/**
 * Nächstes Fach und nächster Termin. `box` = aktuelles Fach (0 = neue Karte).
 * - Nochmal: zurück in Fach 1, heute noch einmal
 * - Schwer: Fach bleibt (neue Karte: Fach 1), Abstand dieses Fachs
 * - Gewusst: ein Fach weiter (höchstens Fach 5), Abstand des neuen Fachs
 */
export function nextReview(
  box: number,
  rating: ReviewRating,
  today: string,
): { box: number; dueOn: string } {
  if (rating === "again") return { box: 1, dueOn: today };
  const next =
    rating === "hard"
      ? Math.max(1, Math.min(box, maxBox))
      : Math.min(Math.max(box, 0) + 1, maxBox);
  return { box: next, dueOn: addDays(today, leitnerIntervals[next - 1]!) };
}

// ── Tagesziel und Serie ──────────────────────────────────────────────────

/**
 * Serie: wie viele Tage in Folge das Ziel erreicht wurde. Ist es heute noch
 * nicht erreicht, zählt die Serie bis gestern (sie ist noch nicht „gerissen“).
 */
export function currentStreak(
  reachedDays: ReadonlySet<string>,
  today: string,
): number {
  let day = reachedDays.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (reachedDays.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

// ── Karten ───────────────────────────────────────────────────────────────

export type CardSource = "letter" | "text" | "teacher" | "quiz";

export type Card = {
  /** Eindeutig je Karte, z. B. „letter:ba“, „text:بَ“, „card:<uuid>“. */
  key: string;
  source: CardSource;
  front: string;
  back: string;
  /** Arabischer Text für die Aussprache-Bibliothek (oder `null`). */
  audioText: string | null;
  lessonTitle: string;
};

export const cardKeys = {
  letter: (id: string) => `letter:${id}`,
  text: (text: string) => `text:${pronunciationKey(text)}`,
  teacher: (id: string) => `card:${id}`,
  quiz: (quizId: string, questionId: string) => `quiz:${quizId}:${questionId}`,
};

/** Karten aus den Übungen einer Lektion: Buchstaben, Silben, Wörter. */
export function cardsFromExercises(
  exercises: readonly ViewerExercise[],
  lessonTitle: string,
): Card[] {
  const cards: Card[] = [];
  for (const exercise of exercises) {
    if (exercise.type === "LETTER_RECOGNITION") {
      for (const id of exercise.data.letters) {
        const letter = arabicLetters.find((l) => l.id === id);
        if (!letter) continue;
        cards.push({
          key: cardKeys.letter(letter.id),
          source: "letter",
          front: letter.char,
          back: `${letter.name} – „${letter.transliteration}“ · ${letter.hint}`,
          audioText: letter.char,
          lessonTitle,
        });
      }
    } else if (exercise.type === "HARAKAT_READING") {
      for (const item of exercise.data.items) {
        cards.push({
          key: cardKeys.text(item.text),
          source: "text",
          front: item.text,
          back: item.transliteration,
          audioText: item.text,
          lessonTitle,
        });
      }
    } else if (exercise.type === "READING_GRID") {
      for (const card of exercise.data.cards) {
        if (exercise.data.splitWords) {
          // Mehrere Silben auf einer Karte: jede Silbe eine Karteikarte.
          for (const word of readingCardWords(card, true)) {
            cards.push({
              key: cardKeys.text(word.text),
              source: "text",
              front: word.text,
              back: word.transliteration,
              audioText: word.text,
              lessonTitle,
            });
          }
          continue;
        }
        cards.push({
          key: cardKeys.text(card.text),
          source: "text",
          front: card.text,
          back: card.meaning
            ? `${card.transliteration} – ${card.meaning}`
            : card.transliteration,
          audioText: card.text,
          lessonTitle,
        });
      }
    } else if (exercise.type === "TEXT_READING") {
      // Sätze und Verse: jedes Wort eine Karte (Umschrift + Bedeutung).
      for (const line of exercise.data.lines) {
        for (const word of line.words) {
          cards.push({
            key: cardKeys.text(word.text),
            source: "text",
            front: word.text,
            back: word.meaning
              ? `${word.transliteration} – ${word.meaning}`
              : word.transliteration,
            audioText: word.text,
            lessonTitle,
          });
        }
      }
    } else {
      for (const word of exercise.data.words) {
        const text = word.syllables.join("");
        cards.push({
          key: cardKeys.text(text),
          source: "text",
          front: text,
          back: word.meaning
            ? `${word.transliteration} – ${word.meaning}`
            : word.transliteration,
          audioText: text,
          lessonTitle,
        });
      }
    }
  }
  return cards;
}

/** Vorderseite auf Arabisch? (für Schrift und Größe) */
export function isArabicFront(card: Pick<Card, "front">): boolean {
  return containsArabic(card.front);
}

export type CardProgress = {
  box: number;
  dueOn: string;
  firstReviewedOn: string;
};

/**
 * Stellt die heutige Sitzung zusammen: zuerst fällige Karten (am längsten
 * überfällig zuerst), dann neue – höchstens `newCardsPerDay` pro Tag
 * (heute schon eingeführte zählen mit).
 */
export function buildSession(
  cards: readonly Card[],
  progress: ReadonlyMap<string, CardProgress>,
  today: string,
): { session: Card[]; dueCount: number; newCount: number } {
  const unique = new Map<string, Card>();
  for (const card of cards) {
    if (!unique.has(card.key)) unique.set(card.key, card);
  }
  const due: { card: Card; progress: CardProgress }[] = [];
  const fresh: Card[] = [];
  for (const card of unique.values()) {
    const state = progress.get(card.key);
    if (!state) fresh.push(card);
    else if (state.dueOn <= today) due.push({ card, progress: state });
  }
  due.sort(
    (a, b) =>
      a.progress.dueOn.localeCompare(b.progress.dueOn) ||
      a.progress.box - b.progress.box,
  );
  const introducedToday = [...progress.values()].filter(
    (state) => state.firstReviewedOn === today,
  ).length;
  const newAllowed = Math.max(0, newCardsPerDay - introducedToday);
  const newCards = fresh.slice(0, newAllowed);
  const session = [...due.map((entry) => entry.card), ...newCards].slice(
    0,
    sessionLimit,
  );
  return { session, dueCount: due.length, newCount: newCards.length };
}
