import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/badge";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import { loadSection } from "@/server/page-data";
import type { SectionSummary } from "@/shared/schemas/catalog";

/** 3 → „٣“ (arabisch-indische Ziffern als ruhige Deko der Level-Karten) */
const arabicDigits = (value: number) =>
  String(value).replace(/\d/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]!);

export async function generateMetadata({
  params,
}: PageProps<"/bereiche/[bereich]">): Promise<Metadata> {
  const { bereich } = await params;
  const section = await loadSection(bereich);
  return { title: `${section.title} – Rushda` };
}

/**
 * Ein Bereich als „Wähle dein Level“: Die Kurse des Bereichs sind die Level,
 * in der Reihenfolge aus der Verwaltung (Level 1 = erster Kurs). Hat der
 * Bereich Unterbereiche (Arabisch → Lesen, Verstehen), stehen zuerst deren
 * Karten da – leere als „Bald verfügbar“ ohne Link.
 */
export default async function SectionPage({
  params,
}: PageProps<"/bereiche/[bereich]">) {
  const { bereich } = await params;
  const section = await loadSection(bereich);
  return (
    <div className="flex flex-col gap-12">
      <Link
        href={
          section.parent ? `/bereiche/${section.parent.slug}` : "/#bereiche"
        }
        className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-ink-muted transition hover:text-ink"
      >
        <Icon name="arrowLeft" className="h-4 w-4 rtl:rotate-180" />
        {section.parent ? (
          <MixedText text={section.parent.title} />
        ) : (
          "Alle Bereiche"
        )}
      </Link>

      <header className="flex flex-col items-center gap-4 text-center">
        <h1 className="font-display text-4xl leading-tight font-bold tracking-tight text-ink sm:text-6xl">
          <MixedText text={section.title} />
        </h1>
        <p className="choose-label text-sm font-semibold tracking-[0.35em] text-brand uppercase sm:text-base">
          {section.courses.length > 0 ? "Wähle dein Level" : "Wähle deinen Weg"}
        </p>
        {section.description && (
          <p className="max-w-xl text-ink-muted">
            <MixedText text={section.description} />
          </p>
        )}
      </header>

      {section.subsections.length > 0 && (
        <section
          aria-labelledby="unterbereiche"
          className="flex flex-col gap-5"
        >
          <h2 id="unterbereiche" className="sr-only">
            Unterbereiche
          </h2>
          <ul className="mx-auto grid w-full max-w-5xl grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-5">
            {section.subsections.map((subsection) => (
              <li key={subsection.id}>
                <SubsectionCard section={subsection} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {section.courses.length > 0 && (
        <section aria-labelledby="kurse" className="flex flex-col gap-5">
          <h2 id="kurse" className="sr-only">
            Kurse
          </h2>
          <ul className="mx-auto grid w-full max-w-5xl grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-5">
            {section.courses.map((course, index) => (
              <li key={course.id}>
                <Link
                  href={`/bereiche/${section.slug}/${course.slug}`}
                  className="level-card group flex h-full min-h-56 flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-soft transition duration-200 hover:-translate-y-1 hover:border-line-strong hover:shadow-lift"
                >
                  {/* Oben: große Level-Ziffer als Deko (im Textfluss – überdeckt
                    nie Text), rechts ggf. „Entwurf“. */}
                  <span className="flex items-start justify-between gap-3">
                    <span
                      aria-hidden="true"
                      lang="ar"
                      dir="rtl"
                      className="-mt-3 text-7xl leading-none text-ink opacity-15"
                    >
                      {arabicDigits(index + 1)}
                    </span>
                    {!course.published && <Badge tone="draft">Entwurf</Badge>}
                  </span>
                  <span className="mt-auto flex items-end justify-between gap-3 pt-6">
                    <span className="flex flex-col gap-1">
                      <span className="text-xs font-semibold tracking-[0.16em] text-brand uppercase">
                        Level {index + 1}
                      </span>
                      <span className="font-display text-xl leading-snug font-bold text-ink">
                        <MixedText text={course.title} />
                      </span>
                      <span className="text-sm text-ink-muted">
                        {course.lessonCount === 1
                          ? "1 Lektion"
                          : `${course.lessonCount} Lektionen`}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-ink transition group-hover:border-ink"
                    >
                      <Icon name="arrowUpRight" className="h-4 w-4" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const cardClass =
  "level-card group flex h-full min-h-56 flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-soft";

/** Karte eines Unterbereichs: Titel, Beschreibung, Zahl der Level – oder „Bald verfügbar“. */
function SubsectionCard({ section }: { section: SectionSummary }) {
  const comingSoon = section.courseCount === 0;
  const content = (
    <>
      {section.titleAr && (
        <span
          aria-hidden="true"
          lang="ar"
          dir="rtl"
          className="-mt-2 self-end text-5xl leading-[1.4] text-ink opacity-15"
        >
          {section.titleAr}
        </span>
      )}
      <span className="mt-auto flex items-end justify-between gap-3 pt-6">
        <span className="flex flex-col gap-1">
          <span className="text-xs font-semibold tracking-[0.16em] text-brand uppercase">
            {comingSoon
              ? "Bald verfügbar"
              : section.courseCount === 1
                ? "1 Level"
                : `${section.courseCount} Level`}
          </span>
          <span className="font-display text-xl leading-snug font-bold text-ink">
            <MixedText text={section.title} />
          </span>
          {section.description && (
            <span className="text-sm text-ink-muted">
              <MixedText text={section.description} />
            </span>
          )}
        </span>
        {!comingSoon && (
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line-strong text-ink transition group-hover:border-ink"
          >
            <Icon name="arrowUpRight" className="h-4 w-4" />
          </span>
        )}
      </span>
    </>
  );
  // Noch kein sichtbares Level: Karte ohne Link (die Seite wäre 404).
  return comingSoon ? (
    <div aria-disabled="true" className={cardClass}>
      {content}
    </div>
  ) : (
    <Link
      href={`/bereiche/${section.slug}`}
      className={`${cardClass} transition duration-200 hover:-translate-y-1 hover:border-line-strong hover:shadow-lift`}
    >
      {content}
    </Link>
  );
}
