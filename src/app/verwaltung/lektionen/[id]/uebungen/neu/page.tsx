import type { Metadata } from "next";
import { createExerciseAction } from "@/app/actions/exercises";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { getLessonForEditor } from "@/server/services/lessons";
import { exerciseTypes } from "@/shared/schemas/exercises";
import { defaultTitle, emptyDraft } from "../../../../uebungen/exercise-draft";
import { ExerciseForm } from "../../../../uebungen/exercise-form";

type Props = PageProps<"/verwaltung/lektionen/[id]/uebungen/neu">;

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN", "TEACHER"]);
  return { title: "Neue Übung – Rushda" };
}

export default async function NewExercisePage({ params, searchParams }: Props) {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const lesson = await orNotFound(getLessonForEditor(user, (await params).id));
  const { typ } = await searchParams;
  const type = exerciseTypes.find((t) => t === typ) ?? "LETTER_RECOGNITION";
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
          { label: "Neue Übung", href: `${lessonHref}/uebungen/neu` },
        ]}
      />
      <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
        Neue Übung
      </h1>
      <ExerciseForm
        // Neuer Schlüssel je Typ: Wechsel über die Adresse setzt das Formular zurück.
        key={type}
        initialTitle={defaultTitle(type)}
        initialDraft={emptyDraft(type)}
        action={createExerciseAction.bind(null, lesson.id)}
        submitLabel="Übung anlegen"
        lessonHref={lessonHref}
      />
    </div>
  );
}
