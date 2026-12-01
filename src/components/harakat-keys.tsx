"use client";

import { type ChangeEvent, type FocusEvent, useRef } from "react";
import { ArabicText } from "@/components/mixed-text";
import { harakat } from "@/shared/harakat";

// Harakat-Tastatur: Nicht jede Tastatur hat Harakat. Die Knöpfe fügen das
// Zeichen an der Schreibmarke des zuletzt benutzten Feldes ein.
// Benutzt in den Editoren für Übungen und Quizze.

type ActiveField = {
  el: HTMLInputElement | HTMLTextAreaElement;
  set: (value: string) => void;
};

export function useHarakatKeys() {
  const active = useRef<ActiveField | null>(null);

  /** Props für ein Eingabefeld, das die Tastatur bedienen kann. */
  function bind(value: string, set: (value: string) => void) {
    return {
      value,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        set(event.target.value),
      onFocus: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        active.current = { el: event.currentTarget, set };
      },
    };
  }

  function insert(mark: string) {
    const field = active.current;
    if (!field) {
      return;
    }
    const { el } = field;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    field.set(el.value.slice(0, start) + mark + el.value.slice(end));
    // Nach dem Neuzeichnen: Schreibmarke hinter das eingefügte Zeichen.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + mark.length, start + mark.length);
    });
  }

  const keys = (
    <div
      role="group"
      aria-label="Harakat einfügen"
      className="flex flex-wrap gap-1 rounded-xl bg-surface-muted p-2"
    >
      <span className="me-2 self-center text-xs text-ink-muted">
        Harakat einfügen:
      </span>
      {harakat.map((haraka) => (
        <button
          key={haraka.id}
          type="button"
          title={`${haraka.name}: ${haraka.description}`}
          aria-label={`${haraka.name} einfügen`}
          // mousedown abfangen: Der Fokus bleibt im Textfeld.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => insert(haraka.mark)}
          className="flex min-w-11 flex-col items-center rounded border border-line-strong bg-surface px-2 py-1 hover:bg-brand-soft"
        >
          {/* ◌ (U+25CC) zeigt, wo das Zeichen sitzt. */}
          <ArabicText className="leading-[1.6]">{`◌${haraka.mark}`}</ArabicText>
          <span className="text-[10px] text-ink-muted">{haraka.name}</span>
        </button>
      ))}
    </div>
  );

  return { bind, keys };
}
