import Link from "next/link";
import { MixedText } from "@/components/mixed-text";
import type { MyQuizResult } from "@/shared/schemas/quizzes";

const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" });

/** Profilseite: alle gemachten Quizze mit bestem und letztem Ergebnis. */
export function MyQuizResults({ results }: { results: MyQuizResult[] }) {
  return (
    <section aria-labelledby="quiz-ergebnisse" className="flex flex-col gap-3">
      <h2 id="quiz-ergebnisse" className="section-title">
        Meine Quiz-Ergebnisse
      </h2>
      {results.length === 0 ? (
        <p className="text-sm text-ink-muted">Noch kein Quiz gemacht.</p>
      ) : (
        <ul className="card flex flex-col divide-y divide-line overflow-hidden">
          {results.map((result) => (
            <li
              key={result.quizId}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:px-5"
            >
              <span className="flex flex-1 flex-col">
                <Link
                  href={result.lesson.href}
                  className="font-medium text-ink hover:text-brand"
                >
                  <MixedText text={result.title} />
                </Link>
                <span className="text-sm text-ink-subtle">
                  <MixedText text={result.lesson.title} /> · zuletzt am{" "}
                  {dateFormat.format(new Date(result.lastAttemptAt))}
                </span>
              </span>
              <span className="rounded-full bg-surface-muted px-3 py-1 text-sm text-ink-muted">
                Bestes: <strong>{result.stats.bestScore}</strong> von{" "}
                {result.stats.total} · Letztes: {result.stats.lastScore} ·{" "}
                {result.stats.attempts === 1
                  ? "1 Versuch"
                  : `${result.stats.attempts} Versuche`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
