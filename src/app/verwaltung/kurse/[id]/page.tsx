import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import {
  deleteCourseAction,
  setCoursePublishedAction,
  updateCourseAction,
} from "@/app/actions/structure";
import {
  assignTeacherAction,
  unassignTeacherAction,
} from "@/app/actions/course-teachers";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteButton } from "@/components/delete-button";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { getCourseTeachers } from "@/server/services/course-teachers";
import {
  getCourseForAdmin,
  listSectionsForAdmin,
} from "@/server/services/structure";
import { CourseForm } from "../../course-form";
import { PublishToggle } from "../../publish-toggle";
import { AssignTeacherForm, RemoveTeacherButton } from "./teacher-forms";

type Props = PageProps<"/verwaltung/kurse/[id]">;

const load = cache(async (id: string) =>
  orNotFound(getCourseForAdmin(await requirePageRole(["ADMIN"]), id)),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await load((await params).id);
  return { title: `${course.title} – Verwaltung – Rushda` };
}

export default async function EditCoursePage({ params }: Props) {
  const course = await load((await params).id);
  const admin = await requirePageRole(["ADMIN"]);
  const [sections, teachers] = await Promise.all([
    listSectionsForAdmin(admin),
    getCourseTeachers(admin, course.id),
  ]);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          {
            label: course.section.title,
            href: `/verwaltung/bereiche/${course.section.id}`,
          },
          { label: course.title, href: `/verwaltung/kurse/${course.id}` },
        ]}
      />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          Level bearbeiten
        </h1>
        <Link
          href={`/bereiche/${course.section.slug}/${course.slug}`}
          className="text-sm text-brand underline"
        >
          Öffentliche Seite ansehen
        </Link>
      </header>

      <PublishToggle
        published={course.published}
        action={setCoursePublishedAction.bind(null, course.id)}
      />

      <CourseForm
        action={updateCourseAction.bind(null, course.id)}
        sections={sections}
        defaults={course}
        submitLabel="Speichern"
      />

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-medium text-ink">Lehrer</h2>
        <p className="text-sm text-ink-muted">
          Zugewiesene Lehrer dürfen die Lektionen dieses Levels bearbeiten.
        </p>
        {teachers.assigned.length === 0 ? (
          <p className="text-ink-muted">Noch kein Lehrer zugewiesen.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line">
            {teachers.assigned.map((teacher) => (
              <li
                key={teacher.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3"
              >
                <span>
                  <span className="font-medium">{teacher.name}</span>{" "}
                  <span className="text-sm text-ink-subtle">
                    {teacher.email}
                  </span>
                </span>
                <RemoveTeacherButton
                  name={teacher.name}
                  action={unassignTeacherAction.bind(
                    null,
                    course.id,
                    teacher.id,
                  )}
                />
              </li>
            ))}
          </ul>
        )}
        <AssignTeacherForm
          // Neu aufbauen, wenn sich die Auswahl ändert (Formular zurücksetzen).
          key={teachers.available.map((t) => t.id).join()}
          available={teachers.available}
          action={assignTeacherAction.bind(null, course.id)}
        />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-xl font-medium text-ink">Lektionen</h2>
        <div>
          <Link
            href={`/verwaltung/kurse/${course.id}/lektionen`}
            className="inline-block rounded-xl bg-brand-fill px-4 py-2 text-sm font-medium text-on-brand-fill hover:bg-brand-fill-hover"
          >
            Lektionen bearbeiten
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-2 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">
          Level löschen
        </h2>
        <p className="text-sm text-ink-muted">
          Nur möglich, wenn das Level keine Lektionen mehr enthält.
        </p>
        <DeleteButton
          action={deleteCourseAction.bind(null, course.id)}
          label="Level löschen"
          confirmText={`Level „${course.title}“ wirklich löschen?`}
        />
      </section>
    </div>
  );
}
