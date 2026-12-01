import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import {
  deleteSectionAction,
  reorderCoursesAction,
  updateSectionAction,
} from "@/app/actions/structure";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteButton } from "@/components/delete-button";
import { SortableList } from "@/components/sortable-list";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import {
  getSectionForAdmin,
  listSectionsForAdmin,
} from "@/server/services/structure";
import { SectionForm } from "../../section-form";

type Props = PageProps<"/verwaltung/bereiche/[id]">;

const load = cache(async (id: string) =>
  orNotFound(getSectionForAdmin(await requirePageRole(["ADMIN"]), id)),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const section = await load((await params).id);
  return { title: `${section.title} – Verwaltung – Rushda` };
}

export default async function EditSectionPage({ params }: Props) {
  const section = await load((await params).id);
  // Übergeordnet sein können nur oberste Bereiche (nicht der Bereich selbst).
  const parents = (
    await listSectionsForAdmin(await requirePageRole(["ADMIN"]))
  ).filter((other) => other.parentId === null && other.id !== section.id);
  const courseItems = section.courses.map((course) => ({
    id: course.id,
    title: course.title,
    href: `/verwaltung/kurse/${course.id}`,
    meta:
      course.lessonCount === 1
        ? "1 Lektion"
        : `${course.lessonCount} Lektionen`,
    badges: course.published
      ? []
      : [{ label: "Entwurf", tone: "draft" as const }],
  }));
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: section.title, href: `/verwaltung/bereiche/${section.id}` },
        ]}
      />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          Bereich bearbeiten
        </h1>
        <Link
          href={`/bereiche/${section.slug}`}
          className="text-sm text-brand underline"
        >
          Öffentliche Seite ansehen
        </Link>
      </header>

      <SectionForm
        action={updateSectionAction.bind(null, section.id)}
        defaults={section}
        parents={parents}
        submitLabel="Speichern"
      />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl font-medium text-ink">Level</h2>
          <Link
            href={`/verwaltung/kurse/neu?bereich=${section.id}`}
            className="rounded-xl bg-brand-fill px-4 py-2 text-sm font-medium text-on-brand-fill hover:bg-brand-fill-hover"
          >
            Neues Level
          </Link>
        </div>
        <p className="text-sm text-ink-muted">
          Die Reihenfolge hier ergibt die Level-Nummer auf der Seite „Wähle dein
          Level“ (oben = Level 1).
        </p>
        {courseItems.length === 0 ? (
          <p className="text-ink-muted">Noch keine Level.</p>
        ) : (
          <SortableList
            key={courseItems.map((item) => item.id).join()}
            items={courseItems}
            onReorder={reorderCoursesAction.bind(null, section.id)}
            label="Level"
          />
        )}
      </section>

      <section className="flex flex-col gap-2 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">
          Bereich löschen
        </h2>
        <p className="text-sm text-ink-muted">
          Nur möglich, wenn der Bereich keine Level mehr enthält.
        </p>
        <DeleteButton
          action={deleteSectionAction.bind(null, section.id)}
          label="Bereich löschen"
          confirmText={`Bereich „${section.title}“ wirklich löschen?`}
        />
      </section>
    </div>
  );
}
