import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/badge";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { MixedText } from "@/components/mixed-text";
import { requirePageRole } from "@/server/auth/page";
import { listEditableCourses } from "@/server/services/lessons";

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN", "TEACHER"]);
  return { title: "Statistik – Rushda" };
}

/** Auswahl: Für welchen Kurs soll die Auswertung gezeigt werden? */
export default async function StatisticsPage() {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const courses = await listEditableCourses(user);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Statistik", href: "/verwaltung/statistik" },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="page-title">Statistik</h1>
        <p className="text-sm text-ink-muted">
          Wie weit sind deine Studenten, und welche Quizfragen fallen schwer?
          Gezählt werden nur Studentenkonten.
        </p>
      </header>
      {courses.length === 0 ? (
        <p className="card p-6 text-ink-muted">
          Dir ist noch kein Level zugewiesen.
        </p>
      ) : (
        <ul aria-label="Level" className="grid gap-3 sm:grid-cols-2">
          {courses.map((course) => (
            <li key={course.id}>
              <Link
                href={`/verwaltung/statistik/${course.id}`}
                className="card-link flex h-full flex-col gap-1 p-4"
              >
                <span className="text-xs text-ink-subtle">
                  <MixedText text={course.section.title} />
                </span>
                <span className="font-medium text-ink">
                  <MixedText text={course.title} />
                </span>
                <span className="flex items-center gap-2 text-sm text-ink-muted">
                  {course.lessonCount === 1
                    ? "1 Lektion"
                    : `${course.lessonCount} Lektionen`}
                  {!course.published && <Badge tone="draft">Entwurf</Badge>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
