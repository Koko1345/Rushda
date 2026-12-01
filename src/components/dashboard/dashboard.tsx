import Link from "next/link";
import { buttonStyles } from "@/components/button";
import { GoalSummary } from "@/components/learning/goal-summary";
import { MixedText } from "@/components/mixed-text";
import { Icon, type IconName } from "@/components/ui/icon";
import type { GoalStatus } from "@/shared/schemas/flashcards";
import type { FeedPost } from "@/shared/schemas/posts";
import type { MyCourseProgress } from "@/shared/schemas/progress";

// Startseite für Angemeldete: alles Wichtige auf einen Blick – angefangene
// Kurse, der heutige Tag, Neues von den Lehrern und Schnellzugriffe.
// Reine Anzeige: Die Daten kommen fertig geprüft aus den Services.

const courseHref = (p: MyCourseProgress) =>
  `/bereiche/${p.section.slug}/${p.course.slug}`;

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Europe/Berlin",
});

/** Kopf einer Dashboard-Karte: Icon, Titel, Unterzeile. */
function CardHeading({
  icon,
  id,
  title,
  subtitle,
}: {
  icon: IconName;
  id: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-brand">
        <Icon name={icon} className="h-4.5 w-4.5" />
      </span>
      <div className="flex flex-col">
        <h2 id={id} className="font-display text-lg font-medium text-ink">
          {title}
        </h2>
        <p className="text-sm text-ink-muted">{subtitle}</p>
      </div>
    </div>
  );
}

/** Kompakte Kachel je Kurs: Titel, Prozent, Balken, nächster Schritt. */
function CourseTile({ progress }: { progress: MyCourseProgress }) {
  return (
    <div className="card flex h-full flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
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
        <span className="font-display text-lg font-medium text-ink tabular-nums">
          {progress.percent} %
        </span>
      </div>
      <span
        role="progressbar"
        aria-label={`Fortschritt im Kurs ${progress.course.title}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        className="block h-1.5 overflow-hidden rounded-full bg-surface-muted"
      >
        <span
          className="block h-full rounded-full bg-brand"
          style={{ width: `${progress.percent}%` }}
        />
      </span>
      <p className="text-sm text-ink-muted tabular-nums">
        {progress.completed} von {progress.total} Lektionen abgeschlossen
      </p>
      {progress.nextLesson && (
        <Link
          href={`${courseHref(progress)}/${progress.nextLesson.slug}`}
          className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
        >
          Weiter: <MixedText text={progress.nextLesson.title} />
          <Icon name="arrowRight" className="h-4 w-4 rtl:rotate-180" />
        </Link>
      )}
    </div>
  );
}

export function Dashboard({
  firstName,
  courses,
  goal,
  review,
  posts,
}: {
  firstName: string;
  courses: MyCourseProgress[];
  goal: GoalStatus;
  review: { dueCount: number; newCount: number };
  posts: FeedPost[];
}) {
  const open = courses.filter((c) => c.nextLesson !== null).slice(0, 4);
  const next = open[0];
  const cardsToday = review.dueCount + review.newCount;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="page-title">Willkommen zurück, {firstName}</h1>
        <p className="text-ink-muted">
          Deine Kurse, dein nächster Schritt und dein Tag – an einem Ort.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          {open.length > 0 ? (
            <section aria-labelledby="weiterlernen">
              <h2 id="weiterlernen" className="sr-only">
                Weiterlernen
              </h2>
              <ul className="grid gap-5 sm:grid-cols-2">
                {open.map((progress) => (
                  <li key={progress.course.id}>
                    <CourseTile progress={progress} />
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <div className="card flex flex-col items-start gap-3 p-5">
              <p className="font-display text-lg font-medium text-ink">
                {courses.length > 0
                  ? "Alle angefangenen Kurse abgeschlossen – gut gemacht!"
                  : "Noch kein Kurs angefangen"}
              </p>
              <p className="text-sm text-ink-muted">
                Such dir unten einen Bereich aus und starte mit der ersten
                Lektion.
              </p>
              <Link href="#bereiche" className={buttonStyles("primary", "sm")}>
                Kurs auswählen
              </Link>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <section
              aria-labelledby="heute"
              className="card flex flex-col gap-4 p-5"
            >
              <CardHeading
                icon="clock"
                id="heute"
                title="Heute"
                subtitle="Dein Tagesziel und deine Karteikarten."
              />
              <GoalSummary status={goal} plain />
              <Link
                href="/wiederholen"
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted p-4 transition hover:border-line-strong"
              >
                <span className="flex flex-col">
                  <span className="font-medium text-ink">Karteikarten</span>
                  <span className="text-sm text-ink-muted tabular-nums">
                    {cardsToday === 0
                      ? "Heute ist nichts fällig."
                      : `${review.dueCount} fällig · ${review.newCount} neu`}
                  </span>
                </span>
                <Icon
                  name="arrowRight"
                  className="h-4 w-4 text-ink-subtle rtl:rotate-180"
                />
              </Link>
            </section>

            <section
              aria-labelledby="naechster-schritt"
              className="card flex flex-col gap-4 p-5"
            >
              <CardHeading
                icon="sparkle"
                id="naechster-schritt"
                title="Dein nächster Schritt"
                subtitle="Da, wo du aufgehört hast."
              />
              {next?.nextLesson ? (
                <div className="flex flex-1 flex-col gap-3">
                  <div className="flex flex-col">
                    <span className="eyebrow">
                      <MixedText text={next.course.title} />
                    </span>
                    <span className="font-display text-xl font-medium text-ink">
                      <MixedText text={next.nextLesson.title} />
                    </span>
                  </div>
                  <Link
                    href={`${courseHref(next)}/${next.nextLesson.slug}`}
                    className={buttonStyles(
                      "primary",
                      "md",
                      "mt-auto self-start",
                    )}
                  >
                    Lektion öffnen
                    <Icon
                      name="arrowRight"
                      className="h-4 w-4 rtl:rotate-180"
                    />
                  </Link>
                </div>
              ) : (
                <p className="text-sm text-ink-muted">
                  Sobald du eine Lektion abschließt, steht hier die nächste.
                </p>
              )}
            </section>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          <section
            aria-labelledby="neu-von-lehrern"
            className="card flex flex-col gap-4 p-5"
          >
            <CardHeading
              icon="users"
              id="neu-von-lehrern"
              title="Neu von den Lehrern"
              subtitle="Die letzten Beiträge im Lern-Feed."
            />
            {posts.length === 0 ? (
              <p className="text-sm text-ink-muted">Noch keine Beiträge.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {posts.map((post) => (
                  <li key={post.id}>
                    <Link
                      href={`/beitraege/${post.id}`}
                      className="flex flex-col gap-0.5 rounded-xl border border-line bg-surface-muted p-3.5 transition hover:border-line-strong"
                    >
                      <span className="eyebrow">
                        <MixedText text={post.section.title} />
                      </span>
                      <span className="font-medium text-ink">
                        <MixedText text={post.title} />
                      </span>
                      <span className="text-xs text-ink-subtle">
                        {post.author.name} ·{" "}
                        {dateFormat.format(new Date(post.publishedAt))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/entdecken" className="link self-start text-sm">
              Alle Beiträge ansehen
            </Link>
          </section>

          <section
            aria-labelledby="schnellzugriff"
            className="card flex flex-col gap-2 p-5"
          >
            <h2
              id="schnellzugriff"
              className="font-display text-lg font-medium text-ink"
            >
              Schnellzugriff
            </h2>
            <ul className="flex flex-col divide-y divide-line">
              {(
                [
                  {
                    href: "/buchstaben",
                    icon: "letters",
                    title: "Buchstaben-Übersicht",
                    text: "Alle 28 Buchstaben zum Anhören",
                  },
                  {
                    href: "/suche",
                    icon: "search",
                    title: "Suche",
                    text: "Lektionen und Beiträge finden",
                  },
                  {
                    href: "/profil#notizen",
                    icon: "book",
                    title: "Meine Notizen",
                    text: "Deine Notizen zu den Lektionen",
                  },
                ] satisfies {
                  href: string;
                  icon: IconName;
                  title: string;
                  text: string;
                }[]
              ).map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex items-start gap-3 py-3"
                  >
                    <Icon
                      name={item.icon}
                      className="mt-0.5 h-4.5 w-4.5 text-brand"
                    />
                    <span className="flex flex-col">
                      <span className="font-medium text-ink group-hover:text-brand">
                        {item.title}
                      </span>
                      <span className="text-sm text-ink-muted">
                        {item.text}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
