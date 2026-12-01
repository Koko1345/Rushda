"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { FormMessage } from "@/components/form-message";
import { useHarakatKeys } from "@/components/harakat-keys";
import type { FormState } from "@/shared/form-state";
import type { QuizData, QuizQuestion } from "@/shared/schemas/quizzes";
import { emptyQuestion } from "./empty-question";

const inputClass =
  "w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

/** Neue Kennung für Fragen/Antworten (im Browser erzeugt). */
function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 12);
}

/**
 * Quiz bearbeiten: Fragen mit 2–6 Antworten, genau eine richtig (Auswahlknopf).
 * Texte dürfen Deutsch und Arabisch mischen (`dir="auto"`: die Richtung folgt
 * dem ersten starken Zeichen).
 */
export function QuizForm({
  initial,
  action,
  lessonHref,
}: {
  /** Startwerte – für ein neues Quiz vom Server erzeugt (stabile IDs). */
  initial: QuizData;
  action: (input: unknown) => Promise<FormState>;
  lessonHref: string;
}) {
  const formId = useId();
  const [title, setTitle] = useState(initial.title);
  const [questions, setQuestions] = useState<QuizQuestion[]>(initial.questions);
  const [state, setState] = useState<FormState>({});
  const [pending, startTransition] = useTransition();
  const { bind, keys } = useHarakatKeys();

  const update = (id: string, change: (q: QuizQuestion) => QuizQuestion) =>
    setQuestions((list) => list.map((q) => (q.id === id ? change(q) : q)));

  function move(index: number, by: -1 | 1) {
    setQuestions((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item!);
      return next;
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      setState(await action({ title, questions }));
    });
  }

  const listErrors = state.fieldErrors?.questions ?? [];

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <FormMessage message={state.message} success={state.success} />
      <div className="flex flex-col gap-1">
        <label htmlFor={`${formId}-title`} className="text-sm font-medium">
          Titel des Quiz
        </label>
        <input
          id={`${formId}-title`}
          {...bind(title, setTitle)}
          dir="auto"
          maxLength={120}
          className={inputClass}
        />
        {state.fieldErrors?.title && (
          <p className="text-sm text-danger">
            {state.fieldErrors.title.join(" ")}
          </p>
        )}
      </div>

      {keys}

      <ol className="flex flex-col gap-4">
        {questions.map((question, index) => {
          const n = index + 1;
          return (
            <li
              key={question.id}
              className="flex flex-col gap-3 rounded-2xl border border-line p-4"
            >
              <fieldset className="flex flex-col gap-3">
                <legend className="flex w-full items-center gap-2 font-medium">
                  Frage {n}
                  <span className="ms-auto flex gap-1">
                    <SmallButton
                      label={`Frage ${n} nach oben`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </SmallButton>
                    <SmallButton
                      label={`Frage ${n} nach unten`}
                      disabled={index === questions.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </SmallButton>
                    <SmallButton
                      label={`Frage ${n} entfernen`}
                      disabled={questions.length === 1}
                      onClick={() =>
                        setQuestions((list) =>
                          list.filter((q) => q.id !== question.id),
                        )
                      }
                    >
                      ×
                    </SmallButton>
                  </span>
                </legend>

                <label className="flex flex-col gap-1 text-sm">
                  Fragetext {n}
                  <input
                    {...bind(question.prompt, (prompt) =>
                      update(question.id, (q) => ({ ...q, prompt })),
                    )}
                    dir="auto"
                    maxLength={500}
                    className={inputClass}
                  />
                </label>

                <div className="flex flex-col gap-2">
                  <span className="text-sm">
                    Antworten – die richtige markieren:
                  </span>
                  {question.options.map((option, optionIndex) => (
                    <div key={option.id} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`${formId}-${question.id}`}
                        checked={question.correctOptionId === option.id}
                        onChange={() =>
                          update(question.id, (q) => ({
                            ...q,
                            correctOptionId: option.id,
                          }))
                        }
                        aria-label={`Antwort ${optionIndex + 1} von Frage ${n} ist richtig`}
                        className="h-5 w-5 accent-[var(--brand-fill)]"
                      />
                      <input
                        {...bind(option.text, (text) =>
                          update(question.id, (q) => ({
                            ...q,
                            options: q.options.map((o) =>
                              o.id === option.id ? { ...o, text } : o,
                            ),
                          })),
                        )}
                        aria-label={`Antwort ${optionIndex + 1} von Frage ${n}`}
                        dir="auto"
                        maxLength={200}
                        className={inputClass}
                      />
                      <SmallButton
                        label={`Antwort ${optionIndex + 1} von Frage ${n} entfernen`}
                        disabled={question.options.length <= 2}
                        onClick={() =>
                          update(question.id, (q) => ({
                            ...q,
                            options: q.options.filter(
                              (o) => o.id !== option.id,
                            ),
                            correctOptionId:
                              q.correctOptionId === option.id
                                ? ""
                                : q.correctOptionId,
                          }))
                        }
                      >
                        ×
                      </SmallButton>
                    </div>
                  ))}
                  {question.options.length < 6 && (
                    <button
                      type="button"
                      className="self-start text-sm underline"
                      onClick={() =>
                        update(question.id, (q) => ({
                          ...q,
                          options: [...q.options, { id: newId(), text: "" }],
                        }))
                      }
                    >
                      + Antwort zu Frage {n}
                    </button>
                  )}
                </div>

                <label className="flex flex-col gap-1 text-sm">
                  Erklärung zu Frage {n} (optional, erscheint nach dem Abgeben)
                  <textarea
                    {...bind(question.explanation, (explanation) =>
                      update(question.id, (q) => ({ ...q, explanation })),
                    )}
                    dir="auto"
                    rows={2}
                    maxLength={1000}
                    className={inputClass}
                  />
                </label>
              </fieldset>
            </li>
          );
        })}
      </ol>

      <Button
        type="button"
        variant="secondary"
        className="self-start"
        onClick={() =>
          setQuestions((list) => [
            ...list,
            emptyQuestion(newId(), [newId(), newId()]),
          ])
        }
      >
        + Frage hinzufügen
      </Button>

      {listErrors.length > 0 && (
        <ul
          aria-label="Fehler im Quiz"
          className="list-disc ps-6 text-sm text-danger"
        >
          {listErrors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Wird gespeichert …" : "Quiz speichern"}
        </Button>
        <Link href={lessonHref} className="text-sm underline">
          Zurück zur Lektion
        </Link>
      </div>
    </form>
  );
}

function SmallButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="h-9 min-w-9 rounded-xl border border-line-strong px-2 text-ink-muted hover:bg-surface-muted disabled:opacity-40"
    >
      {children}
    </button>
  );
}
