"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import {
  nextQuestion,
  recordAnswer,
  type RoundsState,
  scoreText,
  startRounds,
} from "@/shared/exercise-logic";

// Gemeinsame Bausteine der Übungen mit Auswahl-Antworten.

export function StartButton({ onStart }: { onStart: () => void }) {
  return (
    <Button type="button" onClick={onStart} className="self-start">
      Übung starten
    </Button>
  );
}

/**
 * Fragen in Runden: Falsch beantwortete kommen am Ende noch einmal (gemischt),
 * bis alle einmal richtig waren. `prepare` mischt z. B. die Antworten neu.
 * Logik (rein, getestet): `startRounds`/`recordAnswer`/`nextQuestion`.
 */
export function useRetryRounds<Q>(
  build: () => Q[],
  prepare?: (question: Q) => Q,
) {
  const [state, setState] = useState<RoundsState<Q> | null>(null);
  const question =
    state && !state.finished ? state.queue[state.index] : undefined;
  const isLastInRound = state ? state.index === state.queue.length - 1 : false;
  return {
    state,
    question,
    start: () => setState(startRounds(build())),
    /** Zurück zum Start (z. B. beim Verlassen des Fokus-Modus). */
    reset: () => setState(null),
    record: (correct: boolean) =>
      setState((current) => current && recordAnswer(current, correct)),
    next: () =>
      setState((current) => current && nextQuestion(current, prepare)),
    /** Text des Weiter-Knopfs nach der Antwort auf die aktuelle Frage. */
    nextLabel: (answeredCorrectly: boolean) =>
      !isLastInRound
        ? "Weiter"
        : state && (state.wrong.length > 0 || !answeredCorrectly)
          ? "Fehler wiederholen"
          : "Ergebnis ansehen",
  };
}

export function Progress({
  index,
  total,
  round = 1,
}: {
  index: number;
  total: number;
  /** Ab 2: Wiederholung der falsch beantworteten Fragen. */
  round?: number;
}) {
  return (
    <div className="flex items-center gap-3 text-sm text-ink-muted">
      <span>
        {round > 1 && (
          <span className="font-medium text-brand">Wiederholung · </span>
        )}
        Frage {index + 1} von {total}
      </span>
      <span
        aria-hidden="true"
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted"
      >
        <span
          className="block h-full rounded-full bg-brand-fill transition-[width] duration-300"
          style={{ width: `${(index / total) * 100}%` }}
        />
      </span>
    </div>
  );
}

/**
 * Eine Antwort-Schaltfläche. Nach dem Antworten zeigt sie per Farbe UND Text
 * (nicht nur Farbe – wegen Farbsehschwäche), ob sie richtig oder falsch war.
 */
export function OptionButton({
  children,
  onClick,
  state,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  /** null = noch nicht beantwortet. */
  state: null | "correct" | "wrong" | "neutral";
  label?: string;
}) {
  const styles = {
    correct: "border-brand bg-brand-soft text-brand-strong",
    wrong: "border-danger bg-danger-soft text-danger",
    neutral: "border-line opacity-60",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={state !== null}
      aria-label={label}
      data-result={state ?? undefined}
      className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 px-4 py-2 text-lg font-medium transition-colors ${
        state === null
          ? "border-line bg-surface text-ink shadow-soft hover:-translate-y-0.5 hover:border-brand hover:bg-brand-soft"
          : styles[state]
      }`}
    >
      {children}
      {state === "correct" && <span aria-hidden="true">✓</span>}
      {state === "wrong" && <span aria-hidden="true">✗</span>}
    </button>
  );
}

/** Rückmeldung nach einer Antwort + „Weiter“ (bekommt den Fokus). */
export function Feedback({
  correct,
  solution,
  onNext,
  isLast,
  nextLabel,
  children,
}: {
  correct: boolean;
  solution: ReactNode;
  onNext: () => void;
  isLast?: boolean;
  /** Eigener Text für den Weiter-Knopf (sonst nach `isLast`). */
  nextLabel?: string;
  children?: ReactNode;
}) {
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    next.current?.focus();
  }, []);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p
        role="status"
        className={`font-medium ${correct ? "text-brand" : "text-danger"}`}
      >
        {correct ? "Richtig!" : <>Leider falsch – richtig ist: {solution}</>}
      </p>
      {children}
      <Button type="button" ref={next} onClick={onNext} className="ms-auto">
        {nextLabel ?? (isLast ? "Ergebnis ansehen" : "Weiter")}
      </Button>
    </div>
  );
}

export function Result({
  correct,
  total,
  onRestart,
  retried = false,
}: {
  correct: number;
  total: number;
  onRestart: () => void;
  /** Wurden falsche Antworten wiederholt? (Zahl = erster Durchgang) */
  retried?: boolean;
}) {
  const ratio = total === 0 ? 0 : correct / total;
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="status" className="font-display text-2xl font-medium text-ink">
        {retried && "Beim ersten Versuch: "}
        {scoreText(correct, total)}
      </p>
      {retried && (
        <p className="font-medium text-brand">
          Die falschen hast du wiederholt – jetzt hast du alle Fragen richtig
          beantwortet.
        </p>
      )}
      <p className="text-ink-muted">
        {ratio === 1
          ? "Ausgezeichnet – alles richtig!"
          : ratio >= 0.7
            ? "Gut gemacht! Mit etwas Übung sitzt bald alles."
            : "Weiter üben – Wiederholung ist der Schlüssel."}
      </p>
      <Button type="button" variant="secondary" onClick={onRestart}>
        Nochmal üben
      </Button>
    </div>
  );
}

/** Zustand einer Antwort-Schaltfläche nach dem Antworten. */
export function optionState<T>(
  option: T,
  answer: T,
  chosen: T | null,
): null | "correct" | "wrong" | "neutral" {
  if (chosen === null) return null;
  if (option === answer) return "correct";
  if (option === chosen) return "wrong";
  return "neutral";
}
