import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { reorderLessonsAction } from "@/app/actions/lessons";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SortableList } from "@/components/sortable-list";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { getCourseForEditor } from "@/server/services/lessons";

type Props = PageProps<"/verwaltung/kurse/[id]/lektionen">;

// Admin und zugewiesene Lehrer; für alle anderen "gibt es nicht" (404).
const load = cache(async (id: string) =>
  orNotFound(
    getCourseForEditor(await requirePageRole(["ADMIN", "TEACHER"]), id),
  ),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await load((await params).id);
  return { title: `Lektionen: ${course.title} – Rushda` };
}

export default async function CourseLessonsPage({ params }: Props) {
  const course = await load((await params).id);
  const items = course.lessons.map((lesson) => ({
    id: lesson.id,
    title: lesson.title,
    href: `/verwaltung/lektionen/${lesson.id}`,
    badges: [
      ...(lesson.freePreview
        ? [{ label: "Probelektion", tone: "preview" as const }]
        : []),
      ...(!lesson.published
        ? [{ label: "Entwurf", tone: "draft" as const }]
        : []),
    ],
  }));
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          // Admin: über Bereich und Kursdaten; Lehrer: direkt zum Kurs.
          ...(course.isAdmin
            ? [
                {
                  label: course.section.title,
                  href: `/verwaltung/bereiche/${course.section.id}`,
                },
                { label: course.title, href: `/verwaltung/kurse/${course.id}` },
                {
                  label: "Lektionen",
                  href: `/verwaltung/kurse/${course.id}/lektionen`,
                },
              ]
            : [
                {
                  label: course.title,
                  href: `/verwaltung/kurse/${course.id}/lektionen`,
                },
              ]),
        ]}
      />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
            {course.title}
          </h1>
          <p className="text-sm text-ink-muted">
            Lektionen bearbeiten, sortieren und veröffentlichen.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/bereiche/${course.section.slug}/${course.slug}`}
            className="text-sm text-brand underline"
          >
            Level ansehen
          </Link>
          <Link
            href={`/verwaltung/kurse/${course.id}/lektionen/neu`}
            className="rounded-xl bg-brand-fill px-4 py-2 text-sm font-medium text-on-brand-fill hover:bg-brand-fill-hover"
          >
            Neue Lektion
          </Link>
        </div>
      </header>
      {items.length === 0 ? (
        <p className="text-ink-muted">Noch keine Lektionen.</p>
      ) : (
        <SortableList
          key={items.map((item) => item.id).join()}
          items={items}
          onReorder={reorderLessonsAction.bind(null, course.id)}
          label="Lektionen"
        />
      )}
    </div>
  );
}
