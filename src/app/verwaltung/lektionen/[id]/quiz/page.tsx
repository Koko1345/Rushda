import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { deleteQuizAction, saveQuizAction } from "@/app/actions/quizzes";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteButton } from "@/components/delete-button";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { getLessonForEditor } from "@/server/services/lessons";
import { getQuizForEditor } from "@/server/services/quizzes";
import { emptyQuestion } from "./empty-question";
import { QuizForm } from "./quiz-form";

type Props = PageProps<"/verwaltung/lektionen/[id]/quiz">;

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN", "TEACHER"]);
  return { title: "Quiz bearbeiten – Rushda" };
}

export default async function QuizEditorPage({ params }: Props) {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const { id } = await params;
  const lesson = await orNotFound(getLessonForEditor(user, id));
  const quiz = await getQuizForEditor(user, lesson.id);
  const lessonHref = `/verwaltung/lektionen/${lesson.id}`;
  // Neues Quiz: Startwerte HIER erzeugen (nicht im Browser), damit Server- und
  // Browser-HTML dieselben IDs haben.
  const initial = quiz ?? {
    title: `Quiz: ${lesson.title}`,
    questions: [emptyQuestion(randomUUID(), [randomUUID(), randomUUID()])],
  };
  const canDelete =
    quiz !== null && (quiz.attemptCount === 0 || user.role === "ADMIN");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          {
            label: lesson.course.title,
            href: `/verwaltung/kurse/${lesson.courseId}/lektionen`,
          },
          { label: lesson.title, href: lessonHref },
          { label: "Quiz", href: `${lessonHref}/quiz` },
        ]}
      />
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          {quiz ? "Quiz bearbeiten" : "Quiz anlegen"}
        </h1>
        <p className="text-sm text-ink-muted">
          Multiple Choice mit genau einer richtigen Antwort je Frage. Die
          Lösungen sehen Studenten erst nach dem Abgeben.
          {quiz &&
            quiz.attemptCount > 0 &&
            ` Bisher ${quiz.attemptCount === 1 ? "1 Versuch" : `${quiz.attemptCount} Versuche`} – Änderungen gelten nur für neue Versuche.`}
        </p>
      </header>

      <QuizForm
        initial={initial}
        action={saveQuizAction.bind(null, lesson.id)}
        lessonHref={lessonHref}
      />

      {quiz && (
        <section className="flex flex-col gap-2 border-t border-line pt-6">
          <h2 className="font-display text-xl font-medium text-ink">
            Quiz löschen
          </h2>
          {canDelete ? (
            <DeleteButton
              action={deleteQuizAction.bind(null, lesson.id)}
              label="Quiz löschen"
              confirmText={
                quiz.attemptCount > 0
                  ? `Quiz wirklich löschen? Dabei werden auch die Ergebnisse von Studenten gelöscht (${quiz.attemptCount === 1 ? "1 Versuch" : `${quiz.attemptCount} Versuche`}).`
                  : "Quiz wirklich löschen?"
              }
            />
          ) : (
            <p className="text-sm text-ink-muted">
              Für dieses Quiz gibt es schon Ergebnisse. Löschen kann es nur ein
              Administrator.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
