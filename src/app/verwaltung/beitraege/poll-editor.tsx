"use client";

import { useId, useState, useTransition } from "react";
import { setPostPollAction } from "@/app/actions/community";
import { Button } from "@/components/button";
import type { Poll } from "@/shared/schemas/community";

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 12);
}

/**
 * Frage der Woche bearbeiten: Die Frage ist der Titel des Beitrags; hier
 * kommen die Antworten (2–6), die richtige und eine Erklärung dazu.
 * Sobald jemand geantwortet hat, ist die Frage fest (sonst stimmten die
 * Ergebnisse nicht mehr).
 */
export function PollEditor({
  postId,
  initial,
  answerCount,
}: {
  postId: string;
  initial: Poll | null;
  answerCount: number;
}) {
  const formId = useId();
  const [poll, setPoll] = useState<Poll | null>(initial);
  const [state, setState] = useState<{ message?: string; success?: string }>(
    {},
  );
  const [pending, startTransition] = useTransition();
  const locked = answerCount > 0;

  function save(value: Poll | null) {
    startTransition(async () => {
      setState(await setPostPollAction(postId, value));
    });
  }

  if (!poll) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-ink-muted">
          Mach aus dem Beitrag eine „Frage der Woche“: Leser wählen eine Antwort
          und sehen danach Lösung und Ergebnis.
        </p>
        <Button
          type="button"
          variant="secondary"
          className="self-start"
          onClick={() =>
            setPoll({
              options: [
                { id: newId(), text: "" },
                { id: newId(), text: "" },
              ],
              correctOptionId: "",
              explanation: "",
            })
          }
        >
          Frage der Woche hinzufügen
        </Button>
      </div>
    );
  }

  const update = (change: Partial<Poll>) => setPoll({ ...poll, ...change });
  return (
    <div className="flex flex-col gap-3">
      {locked && (
        <p className="rounded-xl bg-warning-soft p-3 text-sm text-warning">
          Es gibt schon{" "}
          {answerCount === 1 ? "1 Antwort" : `${answerCount} Antworten`} – die
          Frage lässt sich nicht mehr ändern.
        </p>
      )}
      <p className="text-sm text-ink-muted">
        Die Frage ist der Titel des Beitrags. Antworten – die richtige
        markieren:
      </p>
      {poll.options.map((option, index) => (
        <div key={option.id} className="flex items-center gap-2">
          <input
            type="radio"
            name={`${formId}-correct`}
            checked={poll.correctOptionId === option.id}
            disabled={locked}
            onChange={() => update({ correctOptionId: option.id })}
            aria-label={`Antwort ${index + 1} ist richtig`}
            className="h-5 w-5 accent-[var(--brand-fill)]"
          />
          <input
            value={option.text}
            disabled={locked}
            onChange={(event) =>
              update({
                options: poll.options.map((o) =>
                  o.id === option.id ? { ...o, text: event.target.value } : o,
                ),
              })
            }
            aria-label={`Antwort ${index + 1}`}
            dir="auto"
            maxLength={200}
            className="field"
          />
          <button
            type="button"
            disabled={locked || poll.options.length <= 2}
            onClick={() =>
              update({
                options: poll.options.filter((o) => o.id !== option.id),
                correctOptionId:
                  poll.correctOptionId === option.id
                    ? ""
                    : poll.correctOptionId,
              })
            }
            aria-label={`Antwort ${index + 1} entfernen`}
            className="h-10 min-w-10 rounded-lg border border-line-strong text-ink-muted disabled:opacity-40"
          >
            ×
          </button>
        </div>
      ))}
      {!locked && poll.options.length < 6 && (
        <button
          type="button"
          onClick={() =>
            update({ options: [...poll.options, { id: newId(), text: "" }] })
          }
          className="self-start text-sm underline"
        >
          + Antwort
        </button>
      )}
      <label className="flex flex-col gap-1 text-sm">
        Erklärung (erscheint nach dem Antworten, optional)
        <textarea
          value={poll.explanation}
          disabled={locked}
          onChange={(event) => update({ explanation: event.target.value })}
          rows={2}
          maxLength={1000}
          dir="auto"
          className="field"
        />
      </label>
      {state.message && <p className="text-sm text-danger">{state.message}</p>}
      {state.success && <p className="text-sm text-brand">{state.success}</p>}
      {!locked && (
        <div className="flex gap-2">
          <Button type="button" disabled={pending} onClick={() => save(poll)}>
            Frage speichern
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setPoll(null);
              if (initial) save(null);
            }}
          >
            Frage entfernen
          </Button>
        </div>
      )}
    </div>
  );
}
