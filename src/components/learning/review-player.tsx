"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { reviewCardAction } from "@/app/actions/flashcards";
import { AudioButton } from "@/components/audio/audio-button";
import { Button } from "@/components/button";
import { GoalSummary } from "@/components/learning/goal-summary";
import { ArabicText, MixedText } from "@/components/mixed-text";
import {
  type ReviewRating,
  reviewRatingLabels,
  reviewRatings,
} from "@/shared/flashcards";
import type { GoalStatus, ReviewCard } from "@/shared/schemas/flashcards";

const sourceLabels: Record<ReviewCard["source"], string> = {
  letter: "Buchstabe",
  text: "Silbe / Wort",
  teacher: "Karte",
  quiz: "Quizfrage",
};

/**
 * Karteikarten-Wiederholung: Vorderseite → umdrehen → bewerten.
 * „Nochmal“ legt die Karte ans Ende der heutigen Runde. Gespeichert wird im
 * Hintergrund (der Server rechnet Fach und Termin aus). Tastatur:
 * Leertaste = umdrehen, 1/2/3 = Nochmal/Schwer/Gewusst.
 */
export function ReviewPlayer({
  cards,
  goal,
}: {
  cards: ReviewCard[];
  goal: GoalStatus;
}) {
  const [queue, setQueue] = useState(cards);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string>();
  const flipButton = useRef<HTMLButtonElement>(null);
  const card = queue[0];

  function rate(rating: ReviewRating) {
    if (!card || !flipped) return;
    setQueue((current) => {
      const [first, ...rest] = current;
      return rating === "again" && first ? [...rest, first] : rest;
    });
    setFlipped(false);
    setReviewed((count) => count + 1);
    setPending((count) => count + 1);
    void reviewCardAction(card.key, rating).then((result) => {
      setPending((count) => count - 1);
      if (result.message) setError(result.message);
    });
  }

  // Tastatur-Kürzel (nicht, während in einem Feld getippt wird).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === " " && !flipped && card) {
        event.preventDefault();
        setFlipped(true);
      } else if (flipped && ["1", "2", "3"].includes(event.key)) {
        rate(reviewRatings[Number(event.key) - 1]!);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Nach dem Bewerten: Fokus zurück auf "Umdrehen" (Tastatur, Screenreader).
  useEffect(() => {
    if (!flipped) flipButton.current?.focus({ preventScroll: true });
  }, [flipped, queue]);

  const status = {
    ...goal,
    today: goal.today + reviewed,
    reached: goal.today + reviewed >= goal.dailyGoal,
  };

  return (
    // aria-busy: Bewertungen werden noch gespeichert (auch für Tests).
    <div className="flex flex-col gap-5" aria-busy={pending > 0}>
      <GoalSummary status={status} />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!card ? (
        <section
          aria-label="Wiederholung"
          className="card flex flex-col items-start gap-3 p-6"
        >
          <h2 className="section-title">
            {reviewed > 0
              ? "Geschafft – für heute ist alles wiederholt."
              : "Heute ist nichts fällig."}
          </h2>
          <p className="text-ink-muted">
            Neue Karten kommen aus Lektionen, die du abschließt, und aus
            Quizfragen, die noch nicht saßen. Morgen geht es weiter.
          </p>
          <Link href="/" className="link">
            Zur Startseite
          </Link>
        </section>
      ) : (
        <section
          aria-label="Wiederholung"
          className="card flex flex-col gap-5 p-6 sm:p-8"
        >
          <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-subtle">
            <span>
              {sourceLabels[card.source]} ·{" "}
              <MixedText text={card.lessonTitle} />
            </span>
            <span className="tabular-nums">
              Noch {queue.length} {queue.length === 1 ? "Karte" : "Karten"}
            </span>
          </p>
          <div
            aria-label="Vorderseite"
            className="flex min-h-32 flex-col items-center justify-center gap-3 text-center"
          >
            {card.frontArabic ? (
              <ArabicText size="xl">{card.front}</ArabicText>
            ) : (
              <p className="font-display text-2xl text-ink">
                <MixedText text={card.front} />
              </p>
            )}
            {card.audioUrl && (
              <AudioButton
                src={card.audioUrl}
                label={`Aussprache von ${card.front}`}
              />
            )}
          </div>
          {flipped ? (
            <>
              <div
                aria-label="Rückseite"
                aria-live="polite"
                className="rounded-2xl bg-surface-muted p-4 text-center text-lg text-ink"
              >
                <MixedText text={card.back} />
              </div>
              <div
                role="group"
                aria-label="Wie gut wusstest du es?"
                className="grid grid-cols-3 gap-2"
              >
                {reviewRatings.map((rating, index) => (
                  <Button
                    key={rating}
                    type="button"
                    variant={rating === "good" ? "primary" : "secondary"}
                    onClick={() => rate(rating)}
                  >
                    {reviewRatingLabels[rating]}
                    <span className="sr-only"> (Taste {index + 1})</span>
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <Button
              ref={flipButton}
              type="button"
              onClick={() => setFlipped(true)}
              className="self-center"
            >
              Umdrehen
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
