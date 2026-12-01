import Link from "next/link";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import type { SectionTree } from "@/shared/schemas/catalog";
import { TreeFrame } from "./tree-frame";

/** Sprungmarke innerhalb der aktuellen Lektion (dritte Ebene im Baum). */
export type LessonPart = { id: string; label: string };

/**
 * Sprungmarken (Text, Buchstaben, Übungen, Quiz, Notiz) unter der offenen
 * Lektion zeigen? Auf Wunsch des Nutzers aus – im Baum stehen nur die
 * Lektionen. Zurück: `true`.
 */
const showLessonParts = false;

/**
 * Inhaltsbaum eines Bereichs: Kurse → Lektionen → (bei der offenen Lektion)
 * Abschnitte. Zeigt nur, was der Service als sichtbar geliefert hat.
 * Auf- und Zuklappen der Kurse mit `<details>` – geht ohne JavaScript und
 * mit der Tastatur.
 */
export function CourseTree({
  tree,
  courseSlug,
  lessonSlug,
  parts = [],
}: {
  tree: SectionTree;
  courseSlug: string;
  lessonSlug?: string;
  parts?: LessonPart[];
}) {
  const sectionHref = `/bereiche/${tree.slug}`;
  return (
    <TreeFrame>
      <Link
        href={sectionHref}
        className="eyebrow block px-2 pb-2 hover:text-brand"
      >
        <MixedText text={tree.title} />
      </Link>
      <ul className="flex flex-col gap-1">
        {tree.courses.map((course) => {
          const courseHref = `${sectionHref}/${course.slug}`;
          const isCurrentCourse = course.slug === courseSlug;
          const onCoursePage = isCurrentCourse && !lessonSlug;
          return (
            <li key={course.id}>
              <details open={isCurrentCourse} className="group">
                <summary className="flex cursor-pointer list-none items-start gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-ink hover:bg-surface-muted [&::-webkit-details-marker]:hidden">
                  <Icon
                    name="chevronRight"
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle transition group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90"
                  />
                  <span className="flex-1">
                    <MixedText text={course.title} />
                    {!course.published && (
                      <span className="ms-1.5 text-xs font-medium text-warning">
                        Entwurf
                      </span>
                    )}
                  </span>
                  {course.progress && course.progress.total > 0 && (
                    <span className="mt-0.5 text-xs font-normal text-ink-subtle tabular-nums">
                      {course.progress.completed}/{course.progress.total}
                      <span className="sr-only"> abgeschlossen</span>
                    </span>
                  )}
                </summary>
                {/* Linie weiter links: Platz für den Haken vor der Nummer. */}
                <ol className="ms-2 mt-0.5 mb-1 flex flex-col gap-px border-s border-line ps-0.5">
                  <li>
                    <Link
                      href={courseHref}
                      aria-current={onCoursePage ? "page" : undefined}
                      data-current={onCoursePage ? "true" : undefined}
                      className={itemClass(onCoursePage)}
                    >
                      <span className="w-4 shrink-0" aria-hidden="true" />
                      <span className="w-5 shrink-0" aria-hidden="true" />
                      Kursübersicht
                    </Link>
                  </li>
                  {course.lessons.map((lesson, index) => {
                    const current =
                      isCurrentCourse && lesson.slug === lessonSlug;
                    // Besucher: Schloss bei Lektionen, die erst nach der
                    // Anmeldung ganz lesbar sind.
                    const locked = !course.progress && !lesson.freePreview;
                    return (
                      <li key={lesson.id}>
                        <Link
                          href={`${courseHref}/${lesson.slug}`}
                          aria-current={current ? "page" : undefined}
                          data-current={current ? "true" : undefined}
                          className={itemClass(current)}
                        >
                          {/* Haken (abgeschlossen) links neben der Nummer –
                              die Nummer bleibt immer sichtbar. */}
                          <span className="flex w-4 shrink-0 justify-center pt-0.5">
                            {lesson.completed && (
                              <>
                                <Icon
                                  name="check"
                                  className="h-4 w-4 text-brand"
                                />
                                <span className="sr-only">abgeschlossen: </span>
                              </>
                            )}
                          </span>
                          <span className="w-5 shrink-0 pt-0.5 text-center text-xs text-ink-subtle tabular-nums">
                            {index + 1}
                          </span>
                          <span className="flex-1">
                            <MixedText text={lesson.title} />
                            {!lesson.published && (
                              <span className="ms-1.5 text-xs font-medium text-warning">
                                Entwurf
                              </span>
                            )}
                          </span>
                          {locked && (
                            <Icon
                              name="lock"
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-subtle"
                            />
                          )}
                        </Link>
                        {/* Nur „Text“ allein lohnt keine Liste. */}
                        {showLessonParts && current && parts.length > 1 && (
                          <ul
                            aria-label="Auf dieser Seite"
                            className="ms-7 mt-px mb-1 flex flex-col"
                          >
                            {parts.map((part) => (
                              <li key={part.id}>
                                <a
                                  href={`#${part.id}`}
                                  className="block rounded-md px-2 py-1 text-xs text-ink-muted hover:bg-surface-muted hover:text-ink"
                                >
                                  {part.label}
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </details>
            </li>
          );
        })}
      </ul>
    </TreeFrame>
  );
}

function itemClass(current: boolean) {
  return `flex items-start gap-1.5 rounded-lg px-2 py-1.5 text-sm transition ${
    current
      ? "bg-brand-soft font-medium text-brand-strong"
      : "text-ink-muted hover:bg-surface-muted hover:text-ink"
  }`;
}
