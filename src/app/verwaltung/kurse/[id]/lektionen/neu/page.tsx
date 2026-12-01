import type { Metadata } from "next";
import { cache } from "react";
import { createLessonAction } from "@/app/actions/lessons";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { getCourseForEditor } from "@/server/services/lessons";
import { LessonForm } from "../../../../lesson-form";

type Props = PageProps<"/verwaltung/kurse/[id]/lektionen/neu">;

const load = cache(async (id: string) =>
  orNotFound(
    getCourseForEditor(await requirePageRole(["ADMIN", "TEACHER"]), id),
  ),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await load((await params).id);
  return { title: "Neue Lektion – Rushda" };
}

export default async function NewLessonPage({ params }: Props) {
  const course = await load((await params).id);
  const lessonsHref = `/verwaltung/kurse/${course.id}/lektionen`;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: course.title, href: lessonsHref },
          { label: "Neue Lektion", href: `${lessonsHref}/neu` },
        ]}
      />
      <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
        Neue Lektion
      </h1>
      <p className="text-sm text-ink-muted">
        Neue Lektionen sind zunächst ein Entwurf und für Studenten unsichtbar.
      </p>
      <LessonForm
        action={createLessonAction.bind(null, course.id)}
        submitLabel="Anlegen"
      />
    </div>
  );
}
