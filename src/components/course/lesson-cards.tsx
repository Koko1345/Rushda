import Link from "next/link";
import { Badge } from "@/components/badge";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import type { CourseDetail } from "@/shared/schemas/catalog";

/**
 * Lektionen als einzelne Karten untereinander: oben klein „Lektion 1“, darunter
 * der Titel und – klein – die Kurzbeschreibung („was man darin macht“).
 * Erledigte Lektionen tragen ein Häkchen.
 */
export function LessonCards({
  lessons,
  base,
}: {
  lessons: CourseDetail["lessons"];
  base: string;
}) {
  return (
    <ol className="flex flex-col gap-3">
      {lessons.map((lesson, index) => (
        <li key={lesson.id}>
          <Link
            href={`${base}/${lesson.slug}`}
            className="card card-link group flex items-center gap-4 p-4 sm:p-5"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="eyebrow">Lektion {index + 1}</span>
                {lesson.freePreview && (
                  <Badge tone="preview">Probelektion</Badge>
                )}
                {!lesson.published && <Badge tone="draft">Entwurf</Badge>}
              </span>
              <span className="font-display text-lg leading-snug font-semibold text-ink">
                <MixedText text={lesson.title} />
              </span>
              {lesson.summary && (
                <span className="text-sm text-ink-muted">
                  <MixedText text={lesson.summary} />
                </span>
              )}
            </span>
            {lesson.completed ? (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-fill text-on-brand-fill">
                <Icon name="check" className="h-4 w-4" />
                <span className="sr-only">abgeschlossen</span>
              </span>
            ) : (
              <Icon
                name="chevronRight"
                className="h-5 w-5 shrink-0 text-ink-subtle transition group-hover:translate-x-0.5 rtl:rotate-180"
              />
            )}
          </Link>
        </li>
      ))}
    </ol>
  );
}
