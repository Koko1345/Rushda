import { Icon } from "@/components/ui/icon";
import type { GoalStatus } from "@/shared/schemas/flashcards";

/**
 * Tagesziel und Serie – bewusst sanft: kein Rot, keine Warnung, wenn ein Tag
 * fehlt. Ein Lernschritt = Karte wiederholt, Lektion abgeschlossen oder Quiz
 * abgegeben. Ohne Hooks: auf dem Server und im Browser nutzbar.
 */
export function GoalSummary({
  status,
  plain = false,
}: {
  status: GoalStatus;
  /** Ohne eigene Karte – wenn die Zusammenfassung schon in einer Karte steht. */
  plain?: boolean;
}) {
  const percent = Math.min(
    100,
    Math.round((status.today / Math.max(1, status.dailyGoal)) * 100),
  );
  return (
    <section
      aria-label="Tagesziel"
      className={`flex flex-col gap-3 ${plain ? "" : "card p-5"}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium text-ink">
          Heute{" "}
          <span className="tabular-nums">
            {status.today} von {status.dailyGoal}
          </span>{" "}
          Lernschritten
        </p>
        <p className="flex items-center gap-1.5 text-sm text-ink-muted">
          <Icon name="sparkle" className="h-4 w-4 text-accent" />
          {status.streak === 0
            ? "Heute beginnt deine Serie"
            : status.streak === 1
              ? "Serie: 1 Tag"
              : `Serie: ${status.streak} Tage`}
        </p>
      </div>
      <span
        role="meter"
        aria-label="Fortschritt zum Tagesziel"
        aria-valuemin={0}
        aria-valuemax={status.dailyGoal}
        aria-valuenow={Math.min(status.today, status.dailyGoal)}
        className="block h-2.5 overflow-hidden rounded-full bg-surface-muted"
      >
        <span
          className="block h-full rounded-full bg-brand-fill transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </span>
      <p className="text-sm text-ink-muted">
        {status.reached
          ? "Tagesziel erreicht – schön, dass du dabei bist!"
          : "Jede wiederholte Karte, jede abgeschlossene Lektion und jedes Quiz zählt."}
      </p>
    </section>
  );
}
