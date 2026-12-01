import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { MixedText } from "@/components/mixed-text";
import { Highlight } from "@/components/search/highlight";
import { Icon } from "@/components/ui/icon";
import { getPageUser } from "@/server/auth/page";
import { ValidationError } from "@/server/errors";
import { search } from "@/server/services/search";
import type { SearchResults } from "@/shared/schemas/search";
import { searchMaxLength } from "@/shared/search";

export const metadata: Metadata = { title: "Suche – Rushda" };

/**
 * Suche über Bereiche, Kurse, Lektionen und Beiträge. Ein einfaches
 * GET-Formular: funktioniert ohne JavaScript, Ergebnisse sind verlinkbar
 * (/suche?q=…).
 */
export default async function SearchPage({
  searchParams,
}: PageProps<"/suche">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const user = await getPageUser();
  let results: SearchResults | null = null;
  let error: string | null = null;
  if (query.trim() !== "") {
    try {
      results = await search(user, { q: query });
    } catch (caught) {
      if (!(caught instanceof ValidationError)) throw caught;
      error = Object.values(caught.fieldErrors).flat()[0] ?? caught.message;
    }
  }
  const total = results
    ? results.sections.length +
      results.courses.length +
      results.lessons.length +
      results.posts.length
    : 0;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="eyebrow">Suche</p>
        <h1 className="page-title">Was möchtest du lernen?</h1>
      </header>
      <form role="search" action="/suche" className="flex gap-2">
        <label htmlFor="suche-q" className="sr-only">
          Suchbegriff
        </label>
        <input
          id="suche-q"
          type="search"
          name="q"
          defaultValue={query}
          autoFocus={query === ""}
          maxLength={searchMaxLength}
          dir="auto"
          placeholder="z. B. Vokale, Reinheit, طهارة"
          className="field flex-1"
        />
        <Button type="submit">
          <Icon name="search" className="h-4 w-4" />
          Suchen
        </Button>
      </form>

      {error && <p className="text-sm text-danger">{error}</p>}

      {results && (
        <p aria-live="polite" className="text-sm text-ink-muted">
          {total === 0
            ? `Keine Treffer für „${results.query}“.`
            : `${total} Treffer für „${results.query}“`}
          {!user && total > 0 && (
            <>
              {" "}
              · Mit einem{" "}
              <Link href="/registrieren" className="link">
                kostenlosen Konto
              </Link>{" "}
              findest du auch Stellen im Text aller Lektionen.
            </>
          )}
        </p>
      )}

      {results && results.sections.length + results.courses.length > 0 && (
        <ResultGroup title="Bereiche und Kurse">
          {results.sections.map((section) => (
            <ResultItem
              key={`s-${section.slug}`}
              href={`/bereiche/${section.slug}`}
              meta="Bereich"
              title={section.title}
              titleAr={section.titleAr}
              text={section.description}
            />
          ))}
          {results.courses.map((course) => (
            <ResultItem
              key={`c-${course.sectionSlug}-${course.slug}`}
              href={`/bereiche/${course.sectionSlug}/${course.slug}`}
              meta={`Kurs · ${course.sectionTitle}`}
              title={course.title}
              text={course.description}
            />
          ))}
        </ResultGroup>
      )}

      {results && results.lessons.length > 0 && (
        <ResultGroup title="Lektionen">
          {results.lessons.map((lesson) => (
            <ResultItem
              key={`l-${lesson.courseSlug}-${lesson.slug}`}
              href={`/bereiche/${lesson.sectionSlug}/${lesson.courseSlug}/${lesson.slug}`}
              meta={lesson.courseTitle}
              title={lesson.title}
              snippet={lesson.snippet}
              badge={lesson.freePreview ? "Probelektion" : undefined}
            />
          ))}
        </ResultGroup>
      )}

      {results && results.posts.length > 0 && (
        <ResultGroup title="Beiträge">
          {results.posts.map((post) => (
            <ResultItem
              key={`p-${post.id}`}
              href={`/beitraege/${post.id}`}
              meta={`Beitrag von ${post.author}`}
              title={post.title}
              snippet={post.snippet}
            />
          ))}
        </ResultGroup>
      )}
    </div>
  );
}

function ResultGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="section-title">{title}</h2>
      <ul className="flex flex-col gap-3">{children}</ul>
    </section>
  );
}

function ResultItem({
  href,
  meta,
  title,
  titleAr,
  text,
  snippet,
  badge,
}: {
  href: string;
  meta: string;
  title: string;
  titleAr?: string | null;
  text?: string;
  snippet?: string | null;
  badge?: string;
}) {
  return (
    <li>
      <Link href={href} className="card-link flex flex-col gap-1.5 p-4">
        <span className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
          <MixedText text={meta} />
          {badge && <Badge tone="preview">{badge}</Badge>}
        </span>
        <span className="font-medium text-ink">
          <MixedText text={title} />
          {titleAr && (
            <span lang="ar" dir="rtl" className="arabic ms-2 text-ink-muted">
              {titleAr}
            </span>
          )}
        </span>
        {snippet ? (
          <span className="text-sm text-ink-muted">
            <Highlight text={snippet} />
          </span>
        ) : (
          text && (
            <span className="text-sm text-ink-muted">
              <MixedText text={text} />
            </span>
          )
        )}
      </Link>
    </li>
  );
}
