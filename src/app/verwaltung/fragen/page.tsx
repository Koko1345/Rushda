import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/badge";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { MixedText } from "@/components/mixed-text";
import { requirePageRole } from "@/server/auth/page";
import { listTeacherQuestions } from "@/server/services/questions";
import { questionFilterSchema } from "@/shared/schemas/community";

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN", "TEACHER"]);
  return { title: "Fragen von Studenten – Rushda" };
}

const timeFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Berlin",
});

/** Kurzer Anfang der Frage für die Liste. */
function preview(body: string) {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > 240 ? `${flat.slice(0, 240)} …` : flat;
}

export default async function QuestionsPage({
  searchParams,
}: PageProps<"/verwaltung/fragen">) {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const { filter: filterParam } = await searchParams;
  const filter = questionFilterSchema.parse(filterParam);
  const questions = await listTeacherQuestions(user, filter);
  const tabClass = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-medium transition ${
      active
        ? "bg-brand-fill text-on-brand-fill"
        : "border border-line-strong text-ink-muted hover:bg-surface-muted"
    }`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Fragen", href: "/verwaltung/fragen" },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="page-title">Fragen von Studenten</h1>
        <p className="text-sm text-ink-muted">
          {user.role === "ADMIN"
            ? "Fragen unter allen Beiträgen."
            : "Fragen unter deinen Beiträgen."}{" "}
          „Offen“ heißt: Der Lehrer des Beitrags hat noch nicht geantwortet.
        </p>
      </header>
      <nav aria-label="Filter" className="flex gap-2">
        <Link
          href="/verwaltung/fragen"
          aria-current={filter === "open" ? "page" : undefined}
          className={tabClass(filter === "open")}
        >
          Offen
        </Link>
        <Link
          href="/verwaltung/fragen?filter=all"
          aria-current={filter === "all" ? "page" : undefined}
          className={tabClass(filter === "all")}
        >
          Alle
        </Link>
      </nav>

      {questions.length === 0 ? (
        <p className="card p-6 text-ink-muted">
          {filter === "open"
            ? "Keine offenen Fragen – alles beantwortet."
            : "Noch keine Fragen unter deinen Beiträgen."}
        </p>
      ) : (
        <ul aria-label="Fragen" className="flex flex-col gap-3">
          {questions.map((question) => (
            <li key={question.id}>
              <Link
                href={`/beitraege/${question.postId}#kommentar-${question.id}`}
                aria-label={`Frage von ${question.author} zu ${question.postTitle}`}
                className="card-link flex flex-col gap-2 p-4 sm:p-5"
              >
                <span className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
                  <span className="font-medium text-ink">
                    {question.author}
                  </span>
                  · {timeFormat.format(new Date(question.createdAt))}
                  {question.answered ? (
                    <Badge tone="success">Beantwortet</Badge>
                  ) : (
                    <Badge tone="draft">Offen</Badge>
                  )}
                </span>
                <span className="text-ink">
                  <MixedText text={preview(question.body)} />
                </span>
                <span className="text-sm text-ink-muted">
                  zu „<MixedText text={question.postTitle} />“
                  {question.replyCount > 0 &&
                    ` · ${question.replyCount === 1 ? "1 Antwort" : `${question.replyCount} Antworten`}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
