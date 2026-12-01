import Link from "next/link";
import { buttonStyles } from "@/components/button";
import { MixedText } from "@/components/mixed-text";
import { ProgressBar } from "@/components/progress/progress-bar";
import type { MyCourseProgress } from "@/shared/schemas/progress";

const courseHref = (p: MyCourseProgress) =>
  `/bereiche/${p.section.slug}/${p.course.slug}`;

function CourseProgressCard({ progress }: { progress: MyCourseProgress }) {
  return (
    <div className="card flex h-full flex-col gap-4 p-5">
      <div className="flex flex-col">
        <span className="eyebrow">
          <MixedText text={progress.section.title} />
        </span>
        <Link
          href={courseHref(progress)}
          className="font-display text-lg font-medium text-ink hover:text-brand"
        >
          <MixedText text={progress.course.title} />
        </Link>
      </div>
      <ProgressBar
        completed={progress.completed}
        total={progress.total}
        label={`Fortschritt im Kurs ${progress.course.title}`}
      />
      {progress.nextLesson ? (
        <Link
          href={`${courseHref(progress)}/${progress.nextLesson.slug}`}
          className={buttonStyles("primary", "sm", "mt-auto self-start")}
        >
          Weiter: <MixedText text={progress.nextLesson.title} />
        </Link>
      ) : (
        <p className="mt-auto text-sm font-medium text-brand">
          ✓ Kurs abgeschlossen
        </p>
      )}
    </div>
  );
}

/** Startseite: bis zu drei angefangene Kurse, zuletzt genutzte zuerst. */
export function ContinueLearning({ courses }: { courses: MyCourseProgress[] }) {
  const open = courses.filter((c) => c.nextLesson !== null).slice(0, 3);
  if (open.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="weiterlernen" className="flex flex-col gap-4">
      <h2 id="weiterlernen" className="section-title">
        Weiterlernen
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {open.map((progress) => (
          <li key={progress.course.id}>
            <CourseProgressCard progress={progress} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Profilseite: alle Kurse mit Fortschritt. */
export function ProgressOverview({ courses }: { courses: MyCourseProgress[] }) {
  return (
    <section aria-labelledby="fortschritt" className="flex flex-col gap-3">
      <h2 id="fortschritt" className="section-title">
        Mein Fortschritt
      </h2>
      {courses.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Noch keine Lektion abgeschlossen.{" "}
          <Link href="/" className="underline">
            Such dir einen Kurs aus
          </Link>{" "}
          und markiere Lektionen mit „Lektion abgeschlossen“.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {courses.map((progress) => (
            <li key={progress.course.id}>
              <CourseProgressCard progress={progress} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
