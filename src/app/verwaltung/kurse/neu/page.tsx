import type { Metadata } from "next";
import { createCourseAction } from "@/app/actions/structure";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { requirePageRole } from "@/server/auth/page";
import { listSectionsForAdmin } from "@/server/services/structure";
import { CourseForm } from "../../course-form";

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN"]);
  return { title: "Neues Level – Rushda" };
}

export default async function NewCoursePage({
  searchParams,
}: PageProps<"/verwaltung/kurse/neu">) {
  const admin = await requirePageRole(["ADMIN"]);
  const sections = await listSectionsForAdmin(admin);
  const { bereich } = await searchParams;
  // Vorauswahl aus ?bereich=…, falls gültig – sonst der erste Bereich.
  const preselected =
    sections.find((s) => s.id === bereich)?.id ?? sections[0]?.id ?? "";
  const parent = sections.find((s) => s.id === preselected);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          ...(parent
            ? [
                {
                  label: parent.title,
                  href: `/verwaltung/bereiche/${parent.id}`,
                },
              ]
            : []),
          { label: "Neues Level", href: "/verwaltung/kurse/neu" },
        ]}
      />
      <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
        Neues Level
      </h1>
      {sections.length === 0 ? (
        <p>Lege zuerst einen Bereich an.</p>
      ) : (
        <>
          <p className="text-sm text-ink-muted">
            Neue Level sind zunächst ein Entwurf und für Studenten unsichtbar.
          </p>
          <CourseForm
            action={createCourseAction}
            sections={sections}
            defaults={{ sectionId: preselected }}
            submitLabel="Anlegen"
          />
        </>
      )}
    </div>
  );
}
