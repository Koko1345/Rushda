import Link from "next/link";
import { Badge } from "@/components/badge";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import type { CourseDetail } from "@/shared/schemas/catalog";

/**
 * Frühere Ansicht der Lektionen auf der Level-Seite: eine Liste in einem
 * Kasten (Nummer bzw. Häkchen, Titel, Badges). Bleibt für `coursePageLayout =
 * "list"` erhalten (siehe ./layout.ts).
 */
export function LessonList({
  lessons,
  base,
}: {
  lessons: CourseDetail["lessons"];
  base: string;
}) {
  return (
    <ol className="card divide-y divide-line overflow-hidden">
      {lessons.map((lesson, index) => (
        <li key={lesson.id}>
          <Link
            href={`${base}/${lesson.slug}`}
            className="group flex items-center gap-4 p-4 transition hover:bg-surface-muted sm:px-5"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-medium tabular-nums ${
                lesson.completed
                  ? "bg-brand-fill text-on-brand-fill"
                  : "border border-line-strong text-ink-muted"
              }`}
            >
              {lesson.completed ? (
                <>
                  <Icon name="check" className="h-4 w-4" />
                  <span className="sr-only">abgeschlossen</span>
                </>
              ) : (
                index + 1
              )}
            </span>
            <span className="flex-1 font-medium text-ink">
              <MixedText text={lesson.title} />
            </span>
            {lesson.freePreview && <Badge tone="preview">Probelektion</Badge>}
            {!lesson.published && <Badge tone="draft">Entwurf</Badge>}
            <Icon
              name="chevronRight"
              className="h-4 w-4 text-ink-subtle transition group-hover:translate-x-0.5 rtl:rotate-180"
            />
          </Link>
        </li>
      ))}
    </ol>
  );
}
