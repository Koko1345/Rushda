"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { submitQuizAction } from "@/app/actions/quizzes";
import { Button } from "@/components/button";
import { useFocusMode } from "@/components/focus/focus-frame";
import { MixedText } from "@/components/mixed-text";
import type {
  QuizResult,
  QuizStats,
  ViewerQuiz,
} from "@/shared/schemas/quizzes";

// Quiz in der Lektion. Der Browser kennt die Lösungen NICHT – er schickt die
// Antworten an den Server und zeigt dessen Auswertung an.

function StatsLine({ stats }: { stats: QuizStats }) {
  return (
    <p className="text-sm text-ink-muted">
      Dein bestes Ergebnis: {stats.bestScore} von {stats.total} ·{" "}
      {stats.attempts === 1 ? "1 Versuch" : `${stats.attempts} Versuche`}
    </p>
  );
}

export function QuizPlayer({
  quiz,
  signedIn,
  lessonCompleted,
}: {
  quiz: ViewerQuiz;
  signedIn: boolean;
  /** Ist die Lektion schon abgeschlossen? (für den Hinweis nach dem Quiz) */
  lessonCompleted: boolean | null;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  // Gestartet = im Fokus-Modus (Lektionstext verdeckt, kein Nachschauen).
  const [started, setStarted] = useState(false);
  useFocusMode(started, () => {
    setStarted(false);
    // Abgebrochen ohne Abgabe: Antworten verwerfen.
    if (!result) setAnswers({});
  });

  const count = quiz.questions.length;
  const answered = Object.keys(answers).length;
  const stats = result?.stats ?? quiz.myStats;

  if (!signedIn) {
    return (
      <div className="flex flex-col gap-2">
        <p>
          {count === 1 ? "1 Frage" : `${count} Fragen`} zum Abschluss der
          Lektion.
        </p>
        <p className="text-sm text-ink-muted">
          <Link href="/registrieren" className="font-medium underline">
            Melde dich kostenlos an
          </Link>
          , um das Quiz zu machen – dein Ergebnis wird gespeichert.
        </p>
      </div>
    );
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(undefined);
    startTransition(async () => {
      const response = await submitQuizAction(quiz.id, answers);
      if (response.ok) {
        setResult(response.result);
        // Zur Auswertung springen (wichtig auf dem Handy).
        requestAnimationFrame(() =>
          document
            .getElementById(`auswertung-${quiz.id}`)
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
        );
      } else {
        setError(response.message);
      }
    });
  }

  if (result) {
    return (
      <div className="flex flex-col gap-4">
        <div
          id={`auswertung-${quiz.id}`}
          className="flex scroll-mt-4 flex-col gap-1"
        >
          <p
            role="status"
            className="font-display text-2xl font-medium text-ink"
          >
            {result.score} von {result.total} richtig
          </p>
          {stats && <StatsLine stats={stats} />}
        </div>
        <ol className="flex flex-col gap-4">
          {result.questions.map((question, index) => (
            <li
              key={question.id}
              data-correct={question.correct}
              className={`flex flex-col gap-2 rounded-2xl border-2 p-4 ${
                question.correct ? "border-brand" : "border-danger"
              }`}
            >
              <p className="font-medium">
                {index + 1}. <MixedText text={question.prompt} />{" "}
                <span
                  className={question.correct ? "text-brand" : "text-danger"}
                >
                  {question.correct ? "✓ richtig" : "✗ falsch"}
                </span>
              </p>
              <ul className="flex flex-col gap-1 text-sm">
                {question.options.map((option) => {
                  const isCorrect = option.id === question.correctOptionId;
                  const isChosen = option.id === question.chosenOptionId;
                  return (
                    <li
                      key={option.id}
                      className={
                        isCorrect
                          ? "font-medium text-brand"
                          : isChosen
                            ? "text-danger line-through"
                            : "text-ink-muted"
                      }
                    >
                      <MixedText text={option.text} />
                      {isCorrect && " – richtige Antwort"}
                      {isChosen && !isCorrect && " – deine Antwort"}
                    </li>
                  );
                })}
              </ul>
              {question.explanation && (
                <p className="text-sm text-ink-muted">
                  <MixedText text={question.explanation} />
                </p>
              )}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setAnswers({});
              setResult(null);
              setStarted(true);
            }}
          >
            Nochmal versuchen
          </Button>
          {lessonCompleted === false && (
            <p className="text-sm text-ink-muted">
              Fertig? Markiere die Lektion unten als abgeschlossen.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p>
          {count === 1 ? "1 Frage" : `${count} Fragen`} zum Abschluss der
          Lektion.
        </p>
        {stats && <StatsLine stats={stats} />}
        <p className="text-sm text-ink-muted">
          Während des Quiz ist der Lektionstext ausgeblendet.
        </p>
        <Button type="button" onClick={() => setStarted(true)}>
          Quiz starten
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {stats && <StatsLine stats={stats} />}
      <ol className="flex flex-col gap-4">
        {quiz.questions.map((question, index) => (
          <li key={question.id}>
            <fieldset className="flex flex-col gap-2 rounded-2xl border border-line p-4">
              <legend className="px-1 font-medium">
                {index + 1}. <MixedText text={question.prompt} />
              </legend>
              {question.options.map((option) => (
                <label
                  key={option.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2 has-checked:border-brand has-checked:bg-brand-soft"
                >
                  <input
                    type="radio"
                    name={`${quiz.id}-${question.id}`}
                    checked={answers[question.id] === option.id}
                    onChange={() =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: option.id,
                      }))
                    }
                    className="h-5 w-5 shrink-0 accent-[var(--brand-fill)]"
                  />
                  <span>
                    <MixedText text={option.text} />
                  </span>
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || answered < count}>
          {pending ? "Wird ausgewertet …" : "Abgeben"}
        </Button>
        <span className="text-sm text-ink-muted">
          {answered} von {count} beantwortet
        </span>
      </div>
      {error && (
        <p aria-live="polite" className="text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
