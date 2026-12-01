import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import {
  deleteLessonAction,
  moveLessonAction,
  setLessonFreePreviewAction,
  setLessonPublishedAction,
  updateLessonAction,
} from "@/app/actions/lessons";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteButton } from "@/components/delete-button";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { listExercisesForEditor } from "@/server/services/exercises";
import {
  getLessonForEditor,
  listLessonMoveTargets,
} from "@/server/services/lessons";
import { listFlashcardsForEditor } from "@/server/services/flashcards";
import { getQuizForEditor } from "@/server/services/quizzes";
import { listMaterialsForEditor } from "@/server/services/materials";
import { LessonForm } from "../../lesson-form";
import { PublishToggle, StatusToggle } from "../../publish-toggle";
import { ExerciseList } from "./exercise-list";
import { MaterialManager } from "./material-manager";
import { FlashcardManager } from "./flashcard-manager";
import { MoveLessonForm } from "./move-lesson-form";

type Props = PageProps<"/verwaltung/lektionen/[id]">;

const load = cache(async (id: string) =>
  orNotFound(
    getLessonForEditor(await requirePageRole(["ADMIN", "TEACHER"]), id),
  ),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await load((await params).id);
  return { title: `${lesson.title} bearbeiten – Rushda` };
}

export default async function EditLessonPage({ params }: Props) {
  const lesson = await load((await params).id);
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const [materials, exercises, quiz, flashcards, moveTargets] =
    await Promise.all([
      listMaterialsForEditor(user, lesson.id),
      listExercisesForEditor(user, lesson.id),
      getQuizForEditor(user, lesson.id),
      listFlashcardsForEditor(user, lesson.id),
      listLessonMoveTargets(user, lesson.id),
    ]);
  const lessonsHref = `/verwaltung/kurse/${lesson.courseId}/lektionen`;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: lesson.course.title, href: lessonsHref },
          { label: lesson.title, href: `/verwaltung/lektionen/${lesson.id}` },
        ]}
      />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          Lektion bearbeiten
        </h1>
        <Link
          href={`/bereiche/${lesson.section.slug}/${lesson.course.slug}/${lesson.slug}`}
          className="text-sm text-brand underline"
        >
          Lektion ansehen
        </Link>
      </header>

      <div className="flex flex-col gap-3 rounded-2xl border border-line p-4">
        <PublishToggle
          published={lesson.published}
          action={setLessonPublishedAction.bind(null, lesson.id)}
        />
        <StatusToggle
          active={lesson.freePreview}
          action={setLessonFreePreviewAction.bind(null, lesson.id)}
          activeBadge={{ label: "Probelektion", tone: "preview" }}
          inactiveBadge={{ label: "Nur für Angemeldete", tone: "neutral" }}
          activateLabel="Als Probelektion freigeben"
          deactivateLabel="Keine Probelektion mehr"
        />
        <p className="text-xs text-ink-subtle">
          Probelektionen können auch Besucher ohne Anmeldung vollständig lesen.
        </p>
      </div>

      <LessonForm
        action={updateLessonAction.bind(null, lesson.id)}
        defaults={lesson}
        submitLabel="Speichern"
      />

      <section className="flex flex-col gap-3 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">Dateien</h2>
        <MaterialManager lessonId={lesson.id} materials={materials} />
      </section>

      <section
        id="uebungen"
        className="flex scroll-mt-4 flex-col gap-3 border-t border-line pt-6"
      >
        <h2 className="font-display text-xl font-medium text-ink">Übungen</h2>
        <ExerciseList
          lessonId={lesson.id}
          exercises={exercises.map(({ id, title, type }) => ({
            id,
            title,
            type,
          }))}
        />
      </section>

      <section
        id="quiz"
        className="flex scroll-mt-4 flex-col gap-3 border-t border-line pt-6"
      >
        <h2 className="font-display text-xl font-medium text-ink">Quiz</h2>
        {quiz ? (
          <p className="text-sm text-ink-muted">
            „{quiz.title}“ – {quiz.questions.length}{" "}
            {quiz.questions.length === 1 ? "Frage" : "Fragen"},{" "}
            {quiz.attemptCount === 1
              ? "1 Versuch"
              : `${quiz.attemptCount} Versuche`}
          </p>
        ) : (
          <p className="text-sm text-ink-muted">
            Noch kein Quiz. Ein Quiz prüft das Verständnis mit
            Multiple-Choice-Fragen; die Ergebnisse werden gespeichert.
          </p>
        )}
        <Link
          href={`/verwaltung/lektionen/${lesson.id}/quiz`}
          className="self-start rounded-xl border border-line-strong px-4 py-2 text-sm font-medium hover:bg-surface-muted"
        >
          {quiz ? "Quiz bearbeiten" : "Quiz anlegen"}
        </Link>
      </section>

      <section
        id="karteikarten"
        className="flex scroll-mt-4 flex-col gap-3 border-t border-line pt-6"
      >
        <h2 className="font-display text-xl font-medium text-ink">
          Karteikarten
        </h2>
        <FlashcardManager lessonId={lesson.id} cards={flashcards} />
      </section>

      <section
        id="level"
        className="flex scroll-mt-4 flex-col gap-3 border-t border-line pt-6"
      >
        <h2 className="font-display text-xl font-medium text-ink">
          Level wechseln
        </h2>
        <MoveLessonForm
          action={moveLessonAction.bind(null, lesson.id)}
          targets={moveTargets}
        />
      </section>

      {lesson.isAdmin && (
        <section className="flex flex-col gap-2 border-t border-line pt-6">
          <h2 className="font-display text-xl font-medium text-ink">
            Lektion löschen
          </h2>
          <DeleteButton
            action={deleteLessonAction.bind(null, lesson.id)}
            label="Lektion löschen"
            confirmText={`Lektion „${lesson.title}“ wirklich löschen? Das kann nicht rückgängig gemacht werden.`}
          />
        </section>
      )}
    </div>
  );
}
