/** Fortschrittsbalken mit Text („3 von 8 Lektionen“) – auch für Screenreader. */
export function ProgressBar({
  completed,
  total,
  label,
}: {
  completed: number;
  total: number;
  /** Wofür, z. B. „Fortschritt im Kurs Das arabische Alphabet“. */
  label: string;
}) {
  const percent = total === 0 ? 0 : Math.floor((completed / total) * 100);
  const text = `${completed} von ${total} ${total === 1 ? "Lektion" : "Lektionen"} abgeschlossen`;
  return (
    <div className="flex flex-col gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={text}
        className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className="h-full rounded-full bg-brand-fill transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-sm text-ink-muted">
        {text} ({percent} %)
      </p>
    </div>
  );
}
