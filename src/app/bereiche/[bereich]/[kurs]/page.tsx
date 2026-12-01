import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/badge";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { AlphabetSection } from "@/components/course/alphabet-section";
import { coursePageLayout } from "@/components/course/layout";
import { LessonCards } from "@/components/course/lesson-cards";
import { LessonList } from "@/components/course/lesson-list";
import { CourseShell } from "@/components/course-tree/course-shell";
import { buttonStyles } from "@/components/button";
import { MixedText } from "@/components/mixed-text";
import { ProgressBar } from "@/components/progress/progress-bar";
import { Icon } from "@/components/ui/icon";
import { getPageUser } from "@/server/auth/page";
import { loadAlphabet, loadCourse, loadSectionTree } from "@/server/page-data";
import { alphabetSectionSlug } from "@/shared/arabic-letters";

export async function generateMetadata({
  params,
}: PageProps<"/bereiche/[bereich]/[kurs]">): Promise<Metadata> {
  const { bereich, kurs } = await params;
  const course = await loadCourse(bereich, kurs);
  return { title: `${course.title} – Rushda` };
}

export default async function CoursePage({
  params,
}: PageProps<"/bereiche/[bereich]/[kurs]">) {
  const { bereich, kurs } = await params;
  const [course, user, tree] = await Promise.all([
    loadCourse(bereich, kurs),
    getPageUser(),
    loadSectionTree(bereich),
  ]);
  const base = `/bereiche/${course.section.slug}/${course.slug}`;
  // Aussehen umschaltbar (src/components/course/layout.ts): "cards" = Karten,
  // kein Baum, Buchstaben in Lektion 1; "list" = frühere Ansicht.
  const cards = coursePageLayout === "cards";
  // Level 1 von „Arabisch lesen“ (erster sichtbarer Kurs des Bereichs) zeigt
  // in der Listen-Ansicht über den Lektionen alle Buchstaben.
  const showLetters =
    !cards &&
    course.section.slug === alphabetSectionSlug &&
    tree.courses[0]?.slug === course.slug;
  const alphabet = showLetters ? await loadAlphabet() : null;
  return (
    <CourseShell tree={tree} courseSlug={course.slug} showTree={!cards}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        <Breadcrumbs
          items={[
            { label: "Start", href: "/" },
            ...(course.section.parent
              ? [
                  {
                    label: course.section.parent.title,
                    href: `/bereiche/${course.section.parent.slug}`,
                  },
                ]
              : []),
            {
              label: course.section.title,
              href: `/bereiche/${course.section.slug}`,
            },
            { label: course.title, href: base },
          ]}
        />
        <header className="flex flex-col gap-3">
          <p className="eyebrow">
            <MixedText
              text={
                course.section.parent
                  ? `${course.section.parent.title} · ${course.section.title}`
                  : course.section.title
              }
            />
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="page-title">
              <MixedText text={course.title} />
            </h1>
            {!course.published && <Badge tone="draft">Entwurf</Badge>}
          </div>
          {course.description && (
            <p className="text-lg text-ink-muted">
              <MixedText text={course.description} />
            </p>
          )}
          {course.canEdit && (
            <Link
              href={`/verwaltung/kurse/${course.id}/lektionen`}
              className="link self-start text-sm"
            >
              Lektionen bearbeiten
            </Link>
          )}
        </header>

        {course.progress && course.progress.total > 0 && (
          <section
            aria-label="Dein Fortschritt"
            className="card flex flex-col gap-4 p-5 sm:p-6"
          >
            <ProgressBar
              completed={course.progress.completed}
              total={course.progress.total}
              label={`Fortschritt im Kurs ${course.title}`}
            />
            {course.progress.nextLesson ? (
              <Link
                href={`${base}/${course.progress.nextLesson.slug}`}
                className={buttonStyles("primary", "md", "self-start")}
              >
                {course.progress.completed === 0 ? "Loslegen" : "Weiterlernen"}:{" "}
                <MixedText text={course.progress.nextLesson.title} />
              </Link>
            ) : (
              <p className="flex items-center gap-2 font-medium text-brand">
                <Icon name="trophy" />
                Alle Lektionen abgeschlossen – gut gemacht!
              </p>
            )}
          </section>
        )}

        {!user && (
          <p className="rounded-2xl border border-brand/20 bg-brand-soft p-4 text-sm text-ink">
            Lektionen mit „Probelektion“ kannst du sofort lesen.{" "}
            <Link href="/registrieren" className="link">
              Registriere dich kostenlos
            </Link>
            , um alle Lektionen vollständig zu lesen.
          </p>
        )}

        {alphabet && <AlphabetSection alphabet={alphabet} />}

        <section aria-labelledby="lektionen" className="flex flex-col gap-4">
          <h2 id="lektionen" className="section-title">
            Lektionen
          </h2>
          {course.lessons.length === 0 ? (
            <p className="text-ink-muted">Noch keine Lektionen.</p>
          ) : cards ? (
            <LessonCards lessons={course.lessons} base={base} />
          ) : (
            <LessonList lessons={course.lessons} base={base} />
          )}
        </section>
      </div>
    </CourseShell>
  );
}
