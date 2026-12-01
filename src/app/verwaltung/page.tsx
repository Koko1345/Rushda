import type { Metadata } from "next";
import Link from "next/link";
import { reorderSectionsAction } from "@/app/actions/structure";
import { Badge } from "@/components/badge";
import { SortableList } from "@/components/sortable-list";
import { requirePageRole } from "@/server/auth/page";
import { listEditableCourses } from "@/server/services/lessons";
import { countOpenQuestions } from "@/server/services/questions";
import { listSectionsForAdmin } from "@/server/services/structure";

// Titel erst nach der Rechteprüfung (sonst verrät der Browser-Tab die Seite).
export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN", "TEACHER"]);
  return { title: "Verwaltung – Rushda" };
}

export default async function ManagementPage() {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const openQuestions = await countOpenQuestions(user);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      {user.role === "ADMIN" ? <AdminSections /> : <MyCourses />}
      <section className="flex flex-col gap-2 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">
          Unterricht
        </h2>
        <Link
          href="/verwaltung/fragen"
          className="link flex items-center gap-2 self-start"
        >
          Fragen von Studenten
          {openQuestions > 0 && (
            <Badge tone="draft">
              {openQuestions === 1 ? "1 offen" : `${openQuestions} offen`}
            </Badge>
          )}
        </Link>
        <Link href="/verwaltung/statistik" className="link self-start">
          Statistik – Fortschritt und schwierige Quizfragen
        </Link>
      </section>
      <section className="flex flex-col gap-2 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">Lern-Feed</h2>
        <Link href="/verwaltung/beitraege" className="link self-start">
          {user.role === "ADMIN" ? "Alle Beiträge" : "Meine Beiträge"}
        </Link>
        {user.role === "ADMIN" && (
          <Link href="/verwaltung/moderation" className="link self-start">
            Moderation – gemeldete Inhalte
          </Link>
        )}
        <p className="text-sm text-ink-muted">
          Kurze Erklärungen, Videos und Hinweise veröffentlichen – sie
          erscheinen sofort unter „Entdecken“.
        </p>
      </section>
      <section className="flex flex-col gap-2 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">Arabisch</h2>
        <Link
          href="/verwaltung/aussprache"
          className="self-start text-brand underline"
        >
          Aussprache-Bibliothek
        </Link>
        <p className="text-sm text-ink-muted">
          Aufnahmen für Buchstaben, Silben und Wörter – und welche noch fehlen.
        </p>
      </section>
    </div>
  );
}

async function AdminSections() {
  const admin = await requirePageRole(["ADMIN"]);
  const sections = await listSectionsForAdmin(admin);
  const items = sections.map((section) => ({
    id: section.id,
    title: section.title,
    href: `/verwaltung/bereiche/${section.id}`,
    meta: [
      section.parentTitle ? `Unterbereich von ${section.parentTitle}` : null,
      section.courseCount === 1 ? "1 Level" : `${section.courseCount} Level`,
    ]
      .filter(Boolean)
      .join(" · "),
  }));
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          Verwaltung
        </h1>
        <Link
          href="/verwaltung/bereiche/neu"
          className="rounded-xl bg-brand-fill px-4 py-2 text-sm font-medium text-on-brand-fill hover:bg-brand-fill-hover"
        >
          Neuer Bereich
        </Link>
      </header>
      <section className="flex flex-col gap-2">
        <h2 className="font-display text-xl font-medium text-ink">Bereiche</h2>
        <p className="text-sm text-ink-muted">
          Reihenfolge ändern: am Griff ⠿ ziehen – oder Griff mit der Tab-Taste
          auswählen, Leertaste, Pfeiltasten, Leertaste.
        </p>
        {items.length === 0 ? (
          <p className="text-ink-muted">Noch keine Bereiche.</p>
        ) : (
          <SortableList
            // Neuer Schlüssel bei geänderten Daten → Liste übernimmt sie.
            key={items.map((item) => item.id).join()}
            items={items}
            onReorder={reorderSectionsAction}
            label="Bereiche"
          />
        )}
      </section>
    </>
  );
}

async function MyCourses() {
  const teacher = await requirePageRole(["TEACHER"]);
  const courses = await listEditableCourses(teacher);
  return (
    <>
      <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
        Meine Level
      </h1>
      {courses.length === 0 ? (
        <p className="text-ink-muted">
          Dir ist noch kein Level zugewiesen. Ein Administrator kann dich einem
          Level zuweisen.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line">
          {courses.map((course) => (
            <li key={course.id}>
              <Link
                href={`/verwaltung/kurse/${course.id}/lektionen`}
                className="flex flex-wrap items-center gap-3 p-4 hover:bg-surface-muted"
              >
                <span className="flex-1">
                  <span className="font-medium">{course.title}</span>
                  <span className="block text-sm text-ink-subtle">
                    {course.section.title}
                  </span>
                </span>
                {!course.published && <Badge tone="draft">Entwurf</Badge>}
                <span className="text-sm text-ink-subtle">
                  {course.lessonCount === 1
                    ? "1 Lektion"
                    : `${course.lessonCount} Lektionen`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
