"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { setLessonCompletedAction } from "@/app/actions/progress";
import { Button, buttonStyles } from "@/components/button";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";

/**
 * „Lektion abgeschlossen“ – zeigt den neuen Zustand sofort an (optimistisch)
 * und speichert im Hintergrund. Schlägt das Speichern fehl, springt er zurück.
 * Doku: https://react.dev/reference/react/useOptimistic
 */
export function CompleteLessonButton({
  lessonId,
  completed,
  goal,
  next,
}: {
  lessonId: string;
  completed: boolean;
  /** Lernziel der Lektion (leer = allgemeiner Hinweis). */
  goal: string;
  /** Nächste Lektion (für „Weiter“ nach dem Abschließen). */
  next: { href: string; title: string } | null;
}) {
  const [optimistic, setOptimistic] = useOptimistic(completed);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function change(value: boolean) {
    setError(undefined);
    startTransition(async () => {
      setOptimistic(value);
      const result = await setLessonCompletedAction(lessonId, value);
      if (result.message) {
        setError(result.message);
      }
    });
  }

  return (
    <section
      aria-label="Lektion abschließen"
      className={`flex flex-col gap-3 rounded-2xl border p-5 transition-colors ${
        optimistic
          ? "border-brand/30 bg-brand-soft"
          : "border-line bg-surface shadow-soft"
      }`}
    >
      {/* Lernziel: was man nach der Lektion können soll – damit klar ist,
          wann man „abgeschlossen“ drücken darf. Bleibt auch danach stehen. */}
      {goal ? (
        <p className="flex items-start gap-2 text-ink">
          <Icon name="flag" className="mt-1 h-4 w-4 shrink-0 text-brand" />
          <MixedText text={goal} />
        </p>
      ) : (
        !optimistic && (
          <p className="text-sm text-ink-muted">
            Markiere die Lektion, wenn du sie durchgearbeitet hast.
          </p>
        )
      )}
      {optimistic ? (
        <div className="flex flex-wrap items-center gap-3">
          <p
            role="status"
            className="flex items-center gap-2 font-medium text-brand"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-fill text-on-brand-fill">
              <Icon name="check" className="h-4 w-4" />
            </span>
            Lektion abgeschlossen
          </p>
          <button
            type="button"
            onClick={() => change(false)}
            disabled={pending}
            className="text-sm text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            Rückgängig
          </button>
          {next && (
            <Link
              href={next.href}
              className={buttonStyles("primary", "md", "ms-auto")}
            >
              Weiter: <MixedText text={next.title} />
              <Icon name="arrowRight" className="h-4 w-4 rtl:rotate-180" />
            </Link>
          )}
        </div>
      ) : (
        <div>
          <Button type="button" onClick={() => change(true)} disabled={pending}>
            Lektion abgeschlossen
          </Button>
        </div>
      )}
      {error && (
        <p aria-live="polite" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
