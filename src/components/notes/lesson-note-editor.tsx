"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { saveLessonNoteAction } from "@/app/actions/notes";
import { useHarakatKeys } from "@/components/harakat-keys";
import { Icon } from "@/components/ui/icon";
import { noteMaxLength, type LessonNote } from "@/shared/schemas/notes";

/** Wartezeit nach dem letzten Tastendruck, bevor gespeichert wird. */
const saveDelayMs = 800;

/**
 * „Meine Notizen“ unter einer Lektion: speichert automatisch kurz nach dem
 * Tippen (auch nach Harakat-Knöpfen) und sofort beim Verlassen des Feldes.
 * Nur für den Nutzer selbst sichtbar.
 */
export function LessonNoteEditor({
  lessonId,
  initial,
}: {
  lessonId: string;
  initial: LessonNote;
}) {
  const [body, setBody] = useState(initial?.body ?? "");
  // Was zuletzt sicher auf dem Server liegt.
  const [savedBody, setSavedBody] = useState(initial?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { bind, keys } = useHarakatKeys();
  // Laufende Nummer der Anfragen: Kommt eine ältere Antwort nach einer
  // neueren an, darf sie den Stand nicht überschreiben ("Wettlauf").
  const request = useRef(0);
  const dirty = body !== savedBody;

  async function persist(text: string) {
    if (text === savedBody) return;
    const id = ++request.current;
    setSaving(true);
    const result = await saveLessonNoteAction(lessonId, text);
    if (id !== request.current) return;
    setSaving(false);
    if (result.ok) {
      setSavedBody(text);
      setSavedOnce(true);
      setError(null);
    } else {
      setError(result.message);
    }
  }

  // useEffectEvent: Der Effekt unten ruft immer die aktuelle `persist` auf,
  // ohne bei jedem Rendern neu zu starten.
  // Doku: https://react.dev/reference/react/useEffectEvent
  const saveLater = useEffectEvent((text: string) => void persist(text));

  // Verzögert speichern: Jede Änderung startet die Wartezeit neu.
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => saveLater(body), saveDelayMs);
    return () => clearTimeout(timer);
  }, [body, dirty]);

  // Ungespeicherte Änderung beim Verlassen der Seite: Browser fragt nach.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const status = error
    ? error
    : saving
      ? "Wird gespeichert …"
      : dirty
        ? "Nicht gespeichert …"
        : savedOnce
          ? "Gespeichert ✓"
          : "Nur für dich sichtbar";

  return (
    <section
      aria-labelledby="meine-notizen"
      className="card flex flex-col gap-3 p-5 sm:p-7"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="meine-notizen"
          className="section-title flex items-center gap-2"
        >
          <Icon name="book" className="h-5 w-5 text-ink-subtle" />
          Meine Notizen
        </h2>
        <p
          aria-live="polite"
          className={`text-sm ${error ? "text-danger" : "text-ink-subtle"}`}
        >
          {status}
        </p>
      </header>
      <label htmlFor={`notiz-${lessonId}`} className="sr-only">
        Meine Notizen zu dieser Lektion
      </label>
      <textarea
        id={`notiz-${lessonId}`}
        {...bind(body, setBody)}
        // Sofort speichern, wenn man das Feld verlässt (z. B. einen Link anklickt).
        onBlur={() => void persist(body)}
        rows={5}
        maxLength={noteMaxLength}
        dir="auto"
        placeholder="Was möchtest du dir merken? Nur du siehst diese Notiz."
        className="field min-h-32"
      />
      {keys}
    </section>
  );
}
