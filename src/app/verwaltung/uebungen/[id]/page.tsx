import type { Metadata } from "next";
import { cache } from "react";
import {
  deleteExerciseAction,
  updateExerciseAction,
} from "@/app/actions/exercises";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteButton } from "@/components/delete-button";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { getExerciseForEditor } from "@/server/services/exercises";
import { getLessonForEditor } from "@/server/services/lessons";
import { draftFromExercise } from "../exercise-draft";
import { ExerciseForm } from "../exercise-form";

type Props = PageProps<"/verwaltung/uebungen/[id]">;

const load = cache(async (id: string) => {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const exercise = await orNotFound(getExerciseForEditor(user, id));
  const lesson = await orNotFound(getLessonForEditor(user, exercise.lessonId));
  return { exercise, lesson };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { exercise } = await load((await params).id);
  return { title: `${exercise.title} bearbeiten – Rushda` };
}

export default async function EditExercisePage({ params }: Props) {
  const { exercise, lesson } = await load((await params).id);
  const lessonHref = `/verwaltung/lektionen/${lesson.id}`;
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
          {
            label: exercise.title,
            href: `/verwaltung/uebungen/${exercise.id}`,
          },
        ]}
      />
      <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
        Übung bearbeiten
      </h1>
      <ExerciseForm
        initialTitle={exercise.title}
        initialDraft={draftFromExercise(exercise)}
        action={updateExerciseAction.bind(null, exercise.id)}
        submitLabel="Speichern"
        lessonHref={lessonHref}
      />
      <section className="flex flex-col gap-2 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">
          Übung löschen
        </h2>
        <DeleteButton
          action={deleteExerciseAction.bind(null, exercise.id)}
          label="Übung löschen"
          confirmText={`Übung „${exercise.title}“ wirklich löschen?`}
        />
      </section>
    </div>
  );
}
