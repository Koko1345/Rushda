"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  createFlashcardAction,
  deleteFlashcardAction,
  updateFlashcardAction,
} from "@/app/actions/flashcards";
import { Button } from "@/components/button";
import { FormMessage } from "@/components/form-message";
import { MixedText } from "@/components/mixed-text";
import type { FormState } from "@/shared/form-state";
import { initialFormState } from "@/shared/form-state";
import type { EditorFlashcard } from "@/shared/schemas/flashcards";

/**
 * Eigene Karteikarten zu einer Lektion (z. B. Vokabeln, Fachbegriffe).
 * Studenten bekommen sie in ihre Wiederholung, sobald sie die Lektion
 * abgeschlossen haben.
 */
export function FlashcardManager({
  lessonId,
  cards,
}: {
  lessonId: string;
  cards: EditorFlashcard[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-muted">
        Buchstaben, Silben und Wörter aus den Übungen werden automatisch zu
        Karten. Hier kannst du eigene ergänzen – Studenten bekommen sie, sobald
        sie die Lektion abgeschlossen haben.
      </p>
      {cards.length > 0 && (
        <ul aria-label="Karteikarten" className="flex flex-col gap-2">
          {cards.map((card) => (
            <CardRow key={card.id} card={card} />
          ))}
        </ul>
      )}
      <CardForm
        action={createFlashcardAction.bind(null, lessonId)}
        submitLabel="Karte hinzufügen"
        resetOnSuccess
      />
    </div>
  );
}

function CardRow({ card }: { card: EditorFlashcard }) {
  const [editing, setEditing] = useState(false);
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteFlashcardAction.bind(null, card.id),
    initialFormState,
  );
  if (editing) {
    return (
      <li className="rounded-xl border border-line p-3">
        <CardForm
          action={updateFlashcardAction.bind(null, card.id)}
          defaults={card}
          submitLabel="Speichern"
          onDone={() => setEditing(false)}
        />
      </li>
    );
  }
  return (
    <li
      aria-label={`Karte: ${card.front}`}
      className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium text-ink">
          <MixedText text={card.front} />
        </span>
        <span className="text-sm text-ink-muted">
          <MixedText text={card.back} />
        </span>
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setEditing(true)}
      >
        Bearbeiten
      </Button>
      <form
        action={deleteAction}
        onSubmit={(event) => {
          if (!window.confirm("Diese Karte wirklich löschen?")) {
            event.preventDefault();
          }
        }}
      >
        <Button type="submit" variant="danger" size="sm" disabled={deleting}>
          Löschen
        </Button>
      </form>
      {deleteState.message && (
        <p className="w-full text-sm text-danger">{deleteState.message}</p>
      )}
    </li>
  );
}

function CardForm({
  action,
  defaults,
  submitLabel,
  resetOnSuccess = false,
  onDone,
}: {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  defaults?: EditorFlashcard;
  submitLabel: string;
  resetOnSuccess?: boolean;
  onDone?: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const result = await action(previous, formData);
      if (result.success) onDone?.();
      return result;
    },
    initialFormState,
  );
  // Nach einem Fehler bleiben die Eingaben stehen.
  const values = state.success ? undefined : state.values;
  // Nach dem Hinzufügen leeren – erst NACH dem Rendern, wenn die Vorgabewerte
  // schon leer sind (Reacts automatisches Zurücksetzen nähme sonst die
  // Eingaben eines vorigen Fehlversuchs).
  useEffect(() => {
    if (state.success && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess]);
  const prefix = defaults ? `karte-${defaults.id}` : "karte-neu";
  return (
    <form
      action={formAction}
      ref={form}
      className="flex flex-col gap-3"
      noValidate
    >
      <FormMessage message={state.message} success={state.success} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id={`${prefix}-front`}
          name="front"
          label="Vorderseite"
          defaultValue={values?.front ?? defaults?.front}
          errors={state.fieldErrors?.front}
        />
        <Field
          id={`${prefix}-back`}
          name="back"
          label="Rückseite"
          defaultValue={values?.back ?? defaults?.back}
          errors={state.fieldErrors?.back}
        />
      </div>
      <Field
        id={`${prefix}-audio`}
        name="audioText"
        label="Aussprache (optional): arabischer Text aus der Aussprache-Bibliothek"
        defaultValue={values?.audioText ?? defaults?.audioText ?? ""}
        errors={state.fieldErrors?.audioText}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {submitLabel}
        </Button>
        {onDone && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            Abbrechen
          </Button>
        )}
      </div>
    </form>
  );
}

function Field({
  id,
  name,
  label,
  defaultValue,
  errors,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue?: string;
  errors?: string[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        defaultValue={defaultValue}
        dir="auto"
        aria-invalid={errors ? true : undefined}
        className="field"
      />
      {errors && <p className="text-sm text-danger">{errors.join(" ")}</p>}
    </div>
  );
}
