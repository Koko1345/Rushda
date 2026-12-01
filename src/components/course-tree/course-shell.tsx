import type { SectionTree } from "@/shared/schemas/catalog";
import { CourseTree, type LessonPart } from "./course-tree";

/**
 * Zwei Spalten für Kurs- und Lektionsseiten: Inhalt links, Baum rechts.
 * Auf dem Handy steht der Baum zugeklappt über dem Inhalt.
 */
export function CourseShell({
  tree,
  courseSlug,
  lessonSlug,
  parts,
  showTree = true,
  children,
}: {
  tree: SectionTree;
  courseSlug: string;
  lessonSlug?: string;
  parts?: LessonPart[];
  /** false = nur der Inhalt, volle Breite (Level-Seite im Karten-Layout). */
  showTree?: boolean;
  children: React.ReactNode;
}) {
  if (!showTree) {
    return <div className="w-full">{children}</div>;
  }
  return (
    <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10">
      <CourseTree
        tree={tree}
        courseSlug={courseSlug}
        lessonSlug={lessonSlug}
        parts={parts}
      />
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">{children}</div>
    </div>
  );
}
