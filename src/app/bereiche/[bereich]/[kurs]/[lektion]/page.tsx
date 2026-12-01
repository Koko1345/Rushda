import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/badge";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { AlphabetSection } from "@/components/course/alphabet-section";
import { coursePageLayout } from "@/components/course/layout";
import { CourseShell } from "@/components/course-tree/course-shell";
import type { LessonPart } from "@/components/course-tree/course-tree";
import { buttonStyles } from "@/components/button";
import { LessonExercises } from "@/components/exercises/lesson-exercises";
import { LessonMaterials } from "@/components/lesson-materials";
import { CompleteLessonButton } from "@/components/progress/complete-lesson-button";
import { FocusFrame } from "@/components/focus/focus-frame";
import { QuizPlayer } from "@/components/quiz/quiz-player";
import { Markdown } from "@/components/markdown/markdown";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import { StarPattern } from "@/components/ui/ornament";
import { LessonNoteEditor } from "@/components/notes/lesson-note-editor";
import { getPageUser } from "@/server/auth/page";
import { getLessonNote } from "@/server/services/notes";
import { loadAlphabet, loadLesson, loadSectionTree } from "@/server/page-data";
import { alphabetSectionSlug } from "@/shared/arabic-letters";

type Props = PageProps<"/bereiche/[bereich]/[kurs]/[lektion]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { bereich, kurs, lektion } = await params;
  const lesson = await loadLesson(bereich, kurs, lektion);
  return { title: `${lesson.title} – ${lesson.course.title} – Rushda` };
}

export default async function LessonPage({ params }: Props) {
  const { bereich, kurs, lektion } = await params;
  const [lesson, tree] = await Promise.all([
    loadLesson(bereich, kurs, lektion),
    loadSectionTree(bereich),
  ]);
  const user = await getPageUser();
  // Notizen nur für Angemeldete (die sehen die Lektion immer ganz).
  const note = user ? await getLessonNote(user, lesson.id) : undefined;
  const courseHref = `/bereiche/${lesson.section.slug}/${lesson.course.slug}`;
  // Karten-Layout: Die Buchstaben-Übersicht steht in der ersten Lektion von
  // Level 1 („Arabisch lesen“) – statt auf der Level-Seite.
  const firstCourse = tree.courses[0];
  const showLetters =
    coursePageLayout === "cards" &&
    lesson.section.slug === alphabetSectionSlug &&
    firstCourse?.slug === lesson.course.slug &&
    firstCourse.lessons[0]?.slug === lesson.slug;
  const alphabet = showLetters ? await loadAlphabet() : null;
  // Sprungmarken im Baum – nur Abschnitte, die es auf der Seite wirklich gibt.
  const parts: LessonPart[] = [
    { id: "lektionstext", label: "Text" },
    ...(alphabet ? [{ id: "buchstaben", label: "Buchstaben" }] : []),
    ...(lesson.materials.length > 0
      ? [{ id: "dateien", label: "Dateien" }]
      : []),
    ...(lesson.exercises.length > 0
      ? [{ id: "uebungen", label: "Übungen" }]
      : []),
    ...(lesson.quiz ? [{ id: "quiz", label: "Quiz" }] : []),
    ...(note !== undefined ? [{ id: "meine-notizen", label: "Notiz" }] : []),
  ];
  return (
    <CourseShell
      tree={tree}
      courseSlug={lesson.course.slug}
      lessonSlug={lesson.slug}
      parts={parts}
    >
      <article className="mx-auto flex w-full max-w-3xl flex-col gap-8">
        {/* Pfad bleibt auch im Fokus-Modus (Quiz) sichtbar. */}
        <div className="focus-keep">
          <Breadcrumbs
            items={[
              { label: "Start", href: "/" },
              ...(lesson.section.parent
                ? [
                    {
                      label: lesson.section.parent.title,
                      href: `/bereiche/${lesson.section.parent.slug}`,
                    },
                  ]
                : []),
              {
                label: lesson.section.title,
                href: `/bereiche/${lesson.section.slug}`,
              },
              { label: lesson.course.title, href: courseHref },
              { label: lesson.title, href: `${courseHref}/${lesson.slug}` },
            ]}
          />
        </div>
        {/* Titel und Text auf EINEM umrandeten Blatt (Wunsch des Nutzers). Zurück
            zum Doppelblatt (mit schrägem zweitem Blatt dahinter): nur "paper". */}
        <div id="lektionstext" className="paper paper-single">
          <header className="flex flex-col gap-3 border-b border-line pb-6">
            <p className="eyebrow">
              <MixedText text={lesson.course.title} />
            </p>
            <h1 className="page-title">
              <MixedText text={lesson.title} />
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              {lesson.freePreview && <Badge tone="preview">Probelektion</Badge>}
              {!lesson.published && <Badge tone="draft">Entwurf</Badge>}
              {lesson.completed && <Badge tone="success">Abgeschlossen</Badge>}
              {lesson.canEdit && (
                <Link
                  href={`/verwaltung/lektionen/${lesson.id}`}
                  className="link ms-auto text-sm"
                >
                  Bearbeiten
                </Link>
              )}
            </div>
          </header>

          <div className="relative pt-6">
            <Markdown audio={lesson.audio}>{lesson.content}</Markdown>
            {lesson.isTeaser && (
              // Sanftes Ausblenden am Ende des Anrisses.
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-surface" />
            )}
          </div>
        </div>

        {alphabet && <AlphabetSection alphabet={alphabet} />}

        <LessonMaterials materials={lesson.materials} />
        <LessonExercises exercises={lesson.exercises} audio={lesson.audio} />

        {lesson.quiz && (
          <section
            aria-labelledby="quiz"
            className="card flex flex-col gap-5 p-5 sm:p-7"
          >
            <header className="focus-keep flex flex-col gap-1">
              <p className="eyebrow flex items-center gap-1.5">
                <Icon name="sparkle" className="h-4 w-4" />
                Quiz
              </p>
              <h2 id="quiz" className="section-title">
                <MixedText text={lesson.quiz.title} />
              </h2>
            </header>
            <FocusFrame>
              <QuizPlayer
                quiz={lesson.quiz}
                signedIn={lesson.completed !== null}
                lessonCompleted={lesson.completed}
              />
            </FocusFrame>
          </section>
        )}

        {note !== undefined && (
          <LessonNoteEditor lessonId={lesson.id} initial={note} />
        )}

        {lesson.isTeaser && (
          <aside className="relative flex flex-col items-start gap-4 overflow-hidden rounded-3xl border border-brand/20 bg-brand-soft p-6 sm:p-8">
            <StarPattern />
            <div className="relative flex flex-col gap-2">
              <h2 className="section-title">
                Lies die ganze Lektion – kostenlos
              </h2>
              <p className="text-ink-muted">
                Mit einem kostenlosen Konto kannst du alle Lektionen vollständig
                lesen
                {hiddenExtras(
                  lesson.hiddenMaterialCount,
                  lesson.hiddenExerciseCount,
                  lesson.hasHiddenQuiz,
                )}
                .
              </p>
            </div>
            <div className="relative flex flex-wrap gap-3">
              <Link href="/registrieren" className={buttonStyles("primary")}>
                Kostenlos registrieren
              </Link>
              <Link href="/anmelden" className={buttonStyles("secondary")}>
                Anmelden
              </Link>
            </div>
          </aside>
        )}

        {lesson.completed !== null && (
          <CompleteLessonButton
            lessonId={lesson.id}
            completed={lesson.completed}
            goal={lesson.goal}
            next={
              lesson.next && {
                href: `${courseHref}/${lesson.next.slug}`,
                title: lesson.next.title,
              }
            }
          />
        )}

        <nav
          aria-label="Lektionen"
          className="grid gap-3 border-t border-line pt-6 sm:grid-cols-2"
        >
          <Link
            href={
              lesson.previous
                ? `${courseHref}/${lesson.previous.slug}`
                : courseHref
            }
            className="card-link flex items-center gap-3 p-4"
          >
            <Icon
              name="arrowLeft"
              className="h-4 w-4 text-ink-subtle rtl:rotate-180"
            />
            <span className="flex flex-col">
              <span className="text-xs text-ink-subtle">
                {lesson.previous ? "Vorige Lektion" : "Zurück"}
              </span>
              <span className="font-medium text-ink">
                {lesson.previous ? (
                  <MixedText text={lesson.previous.title} />
                ) : (
                  "Zum Kurs"
                )}
              </span>
            </span>
          </Link>
          {lesson.next && (
            <Link
              href={`${courseHref}/${lesson.next.slug}`}
              className="card-link flex items-center justify-end gap-3 p-4 text-end"
            >
              <span className="flex flex-col">
                <span className="text-xs text-ink-subtle">Nächste Lektion</span>
                <span className="font-medium text-ink">
                  <MixedText text={lesson.next.title} />
                </span>
              </span>
              <Icon
                name="arrowRight"
                className="h-4 w-4 text-ink-subtle rtl:rotate-180"
              />
            </Link>
          )}
        </nav>
      </article>
    </CourseShell>
  );
}

/** „ – dazu gehören hier 3 Dateien, 2 Übungen und ein Quiz“ (oder nichts). */
function hiddenExtras(
  materials: number,
  exercises: number,
  quiz: boolean,
): string {
  const parts = [
    materials === 1 ? "1 Datei" : materials > 1 ? `${materials} Dateien` : "",
    exercises === 1 ? "1 Übung" : exercises > 1 ? `${exercises} Übungen` : "",
    quiz ? "ein Quiz" : "",
  ].filter(Boolean);
  if (parts.length === 0) {
    return "";
  }
  const last = parts.pop()!;
  return ` – dazu gehören hier ${parts.length > 0 ? `${parts.join(", ")} und ${last}` : last}`;
}
