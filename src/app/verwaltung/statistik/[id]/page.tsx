import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@/components/badge";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { MixedText } from "@/components/mixed-text";
import { requirePageRole } from "@/server/auth/page";
import { NotFoundError } from "@/server/errors";
import { getCourseDashboard } from "@/server/services/teaching-stats";
import type { CourseDashboard } from "@/shared/schemas/teaching";

type Props = PageProps<"/verwaltung/statistik/[id]">;

async function load(id: string): Promise<CourseDashboard> {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  try {
    return await getCourseDashboard(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const dashboard = await load(id);
  return { title: `Statistik: ${dashboard.course.title} – Rushda` };
}

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeZone: "Europe/Berlin",
});

/** Waagerechter Balken für einen Anteil (0–100). */
function Bar({ percent, label }: { percent: number; label: string }) {
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="block h-2 w-full overflow-hidden rounded-full bg-surface-muted"
    >
      <span
        className="block h-full rounded-full bg-brand-fill"
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}

export default async function CourseStatisticsPage({ params }: Props) {
  const { id } = await params;
  const data = await load(id);
  const maxCompleted = Math.max(1, data.studentCount);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Statistik", href: "/verwaltung/statistik" },
          { label: data.course.title, href: `/verwaltung/statistik/${id}` },
        ]}
      />
      <header className="flex flex-col gap-1">
        <p className="eyebrow">
          <MixedText text={data.course.section} />
        </p>
        <h1 className="page-title">
          <MixedText text={data.course.title} />
        </h1>
        <p className="text-ink-muted">
          {data.studentCount === 1
            ? "1 Student hat"
            : `${data.studentCount} Studenten haben`}{" "}
          in diesem Level schon etwas abgeschlossen oder ein Quiz gemacht.
        </p>
      </header>

      <section aria-labelledby="lektionen" className="flex flex-col gap-3">
        <h2 id="lektionen" className="section-title">
          Lektionen
        </h2>
        {data.lessons.length === 0 ? (
          <p className="text-sm text-ink-muted">Noch keine Lektionen.</p>
        ) : (
          <ul className="card flex flex-col divide-y divide-line">
            {data.lessons.map((lesson) => (
              <li
                key={lesson.id}
                className="grid gap-2 p-4 sm:grid-cols-[1fr_12rem] sm:items-center"
              >
                <span className="flex flex-wrap items-center gap-2 text-ink">
                  <MixedText text={lesson.title} />
                  {!lesson.published && <Badge tone="draft">Entwurf</Badge>}
                </span>
                <span className="flex items-center gap-3 text-sm text-ink-muted">
                  <Bar
                    percent={Math.round(
                      (lesson.completedCount / maxCompleted) * 100,
                    )}
                    label={`${lesson.title}: abgeschlossen`}
                  />
                  <span className="w-20 shrink-0 text-end tabular-nums">
                    {lesson.completedCount} / {data.studentCount}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="quizze" className="flex flex-col gap-3">
        <h2 id="quizze" className="section-title">
          Quizze
        </h2>
        {data.quizzes.length === 0 ? (
          <p className="text-sm text-ink-muted">
            In diesem Level gibt es noch kein Quiz.
          </p>
        ) : (
          data.quizzes.map((quiz) => (
            <article
              key={quiz.id}
              aria-label={`Quiz: ${quiz.title}`}
              className="card flex flex-col gap-3 p-5"
            >
              <header className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium text-ink">
                  <MixedText text={quiz.title} />
                  <span className="ms-2 text-sm font-normal text-ink-subtle">
                    (<MixedText text={quiz.lessonTitle} />)
                  </span>
                </h3>
                <p className="text-sm text-ink-muted">
                  {quiz.studentCount === 1
                    ? "1 Student"
                    : `${quiz.studentCount} Studenten`}{" "}
                  · {quiz.attemptCount} Versuche
                  {quiz.averagePercent !== null &&
                    ` · Ø ${quiz.averagePercent} %`}
                </p>
              </header>
              {quiz.hardest.length === 0 ? (
                <p className="text-sm text-ink-muted">Noch keine Versuche.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  <h4 className="text-sm font-medium text-ink">
                    Schwierigste Fragen
                  </h4>
                  <ol className="flex flex-col gap-2">
                    {quiz.hardest.map((question) => (
                      <li
                        key={question.questionId}
                        className="flex flex-col gap-1 rounded-xl bg-surface-muted p-3 text-sm"
                      >
                        <span className="text-ink">
                          <MixedText text={question.prompt} />
                        </span>
                        <span className="text-ink-muted">
                          {question.wrongPercent} % falsch ({question.wrong} von{" "}
                          {question.answered})
                          {question.commonWrongAnswer !== null && (
                            <>
                              {" "}
                              · häufigste falsche Antwort: „
                              <MixedText text={question.commonWrongAnswer} />“
                            </>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </article>
          ))
        )}
      </section>

      <section aria-labelledby="studenten" className="flex flex-col gap-3">
        <h2 id="studenten" className="section-title">
          Studenten
        </h2>
        {data.students.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Noch hat niemand in diesem Level gelernt.
          </p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-start text-ink-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="p-3 text-start font-medium">
                    Name
                  </th>
                  <th scope="col" className="p-3 text-start font-medium">
                    Fortschritt
                  </th>
                  <th scope="col" className="p-3 text-end font-medium">
                    Ø Quiz
                  </th>
                  <th scope="col" className="p-3 text-end font-medium">
                    Zuletzt aktiv
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.students.map((student) => (
                  <tr key={student.id}>
                    <td className="p-3 text-ink">{student.name}</td>
                    <td className="min-w-40 p-3">
                      <span className="flex items-center gap-2">
                        <Bar
                          percent={student.percent}
                          label={`${student.name}: Fortschritt`}
                        />
                        <span className="w-24 shrink-0 text-end text-ink-muted tabular-nums">
                          {student.completed}/{student.total} ·{" "}
                          {student.percent} %
                        </span>
                      </span>
                    </td>
                    <td className="p-3 text-end text-ink-muted tabular-nums">
                      {student.quizAverage === null
                        ? "–"
                        : `${student.quizAverage} %`}
                    </td>
                    <td className="p-3 text-end text-ink-muted">
                      {dateFormat.format(new Date(student.lastActivityAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
