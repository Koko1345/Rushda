"use client";

import { useState, useTransition } from "react";
import { answerPollAction } from "@/app/actions/community";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import type { ViewerPoll } from "@/shared/schemas/community";

/**
 * Frage der Woche: erst antworten, dann Lösung, Erklärung und Verteilung.
 * Bewertet und gespeichert wird auf dem Server – der Browser kennt die Lösung
 * vor der Antwort nicht.
 */
export function PollView({
  postId,
  poll: initialPoll,
}: {
  postId: string;
  poll: ViewerPoll;
}) {
  // Nach dem Antworten kommt die Frage MIT Ergebnissen vom Server zurück.
  const [poll, setPoll] = useState(initialPoll);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-accent-line/40 bg-accent-soft/50 p-4">
      <p className="eyebrow flex items-center gap-1.5">
        <Icon name="sparkle" className="h-4 w-4" />
        Frage der Woche
      </p>
      <ul className="flex flex-col gap-2" aria-label="Antworten">
        {poll.options.map((option) => {
          const correct = poll.correctOptionId === option.id;
          const mine = poll.myAnswer === option.id;
          return (
            <li key={option.id}>
              {poll.canAnswer ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const result = await answerPollAction(postId, option.id);
                      if (result.message) setError(result.message);
                      else if (result.poll) setPoll(result.poll);
                    })
                  }
                  className="flex min-h-11 w-full items-center rounded-xl border border-line-strong bg-surface px-4 py-2 text-start text-ink transition hover:border-brand hover:bg-brand-soft"
                >
                  <MixedText text={option.text} />
                </button>
              ) : (
                <div
                  className={`relative overflow-hidden rounded-xl border px-4 py-2 ${
                    correct
                      ? "border-brand"
                      : mine
                        ? "border-danger/60"
                        : "border-line"
                  } bg-surface`}
                >
                  {/* Balken für den Anteil */}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 start-0 ${correct ? "bg-brand-soft" : "bg-surface-muted"}`}
                    style={{ width: `${option.percent ?? 0}%` }}
                  />
                  <span className="relative flex items-center gap-2">
                    <span className="flex-1 text-ink">
                      <MixedText text={option.text} />
                      {correct && (
                        <span className="ms-2 text-sm font-medium text-brand">
                          ✓ richtig
                        </span>
                      )}
                      {mine && !correct && (
                        <span className="ms-2 text-sm text-danger">
                          deine Antwort
                        </span>
                      )}
                    </span>
                    {option.percent !== null && (
                      <span className="text-sm text-ink-muted tabular-nums">
                        {option.percent} %
                      </span>
                    )}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {poll.resultsVisible ? (
        <p className="text-sm text-ink-muted">
          {poll.total === 1 ? "1 Antwort" : `${poll.total} Antworten`}
          {poll.explanation && (
            <>
              {" "}
              · <MixedText text={poll.explanation} />
            </>
          )}
        </p>
      ) : (
        <p className="text-sm text-ink-muted">
          Wähle eine Antwort – danach siehst du die Lösung.
        </p>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
