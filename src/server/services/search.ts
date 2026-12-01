import "server-only";
import { and, desc, eq, inArray, isNull, or, type SQL, sql } from "drizzle-orm";
import {
  canReadFullLesson,
  canViewCourse,
  canViewLesson,
} from "@/server/auth/content-access";
import type { CurrentUser } from "@/server/auth/permissions";
import { isPublicPost } from "@/server/auth/post-access";
import { db } from "@/server/db";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { courses, lessons, posts, sections, users } from "@/server/db/schema";
import { parseInput } from "@/server/errors";
import { getAssignedCourseIds, listSections } from "@/server/services/catalog";
import {
  highlightEnd,
  highlightStart,
  searchInputSchema,
  type SearchResults,
} from "@/shared/schemas/search";
import {
  alifVariants,
  arabicMarksPattern,
  buildPrefixQuery,
  plainAlif,
} from "@/shared/search";

// Volltextsuche (PostgreSQL) über Bereiche, Kurse, Lektionen und Beiträge.
// Es gelten dieselben Sichtbarkeitsregeln wie überall (content-access.ts,
// post-access.ts): Besucher finden gesperrte Lektionen und Beiträge nur über
// den TITEL – nie über Wörter im Text, den sie nicht lesen dürfen.

const limits = { sections: 5, courses: 10, lessons: 20, posts: 20 };

/** Spalte wie die Suchspalten vereinfachen (siehe db/schema/search.ts). */
function normalized(column: AnyPgColumn): SQL {
  return sql`translate(regexp_replace(coalesce(${column}, ''), ${arabicMarksPattern}, '', 'g'), ${alifVariants}, ${plainAlif})`;
}

/** Nur den Titel durchsuchen (für Besucher bei gesperrten Inhalten). */
function titleMatches(column: AnyPgColumn, query: SQL): SQL<boolean> {
  return sql<boolean>`to_tsvector('german'::regconfig, ${normalized(column)}) @@ ${query}`;
}

/** Ausschnitt mit Treffern zwischen ⟦ ⟧ (kein HTML!). */
function headline(column: AnyPgColumn, query: SQL): SQL<string> {
  const options = `MaxFragments=1, MaxWords=24, MinWords=8, ShortWord=2, StartSel=${highlightStart}, StopSel=${highlightEnd}`;
  return sql<string>`ts_headline('german'::regconfig, ${column}, ${query}, ${options})`;
}

/** Markdown-Zeichen aus dem Ausschnitt entfernen, Leerraum glätten. */
function cleanSnippet(text: string): string {
  return text
    .replace(/[#*_`>|[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function shorten(text: string, max = 180): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)} …` : flat;
}

export async function search(
  actor: CurrentUser | null,
  input: unknown,
): Promise<SearchResults> {
  const { q } = parseInput(searchInputSchema, input);
  const prefixQuery = buildPrefixQuery(q);
  const empty = { query: q, sections: [], courses: [], lessons: [], posts: [] };
  if (!prefixQuery) return empty;
  const query = sql`to_tsquery('german'::regconfig, ${prefixQuery})`;
  const assigned = await getAssignedCourseIds(actor);
  const isAdmin = actor?.role === "ADMIN";

  // Vorfilter in SQL (Admin: alles; Lehrer: zusätzlich eigene Kurse) –
  // danach prüfen die zentralen Regeln jede Zeile noch einmal.
  const visibleCourse = isAdmin
    ? undefined
    : assigned.size > 0
      ? or(eq(courses.published, true), inArray(courses.id, [...assigned]))
      : eq(courses.published, true);

  const [sectionRows, visibleSections, courseRows, lessonRows, postRows] =
    await Promise.all([
      db
        .select({
          id: sections.id,
          slug: sections.slug,
          title: sections.title,
          titleAr: sections.titleAr,
          description: sections.description,
        })
        .from(sections)
        .where(sql`${sections.searchVector} @@ ${query}`)
        .orderBy(desc(sql`ts_rank(${sections.searchVector}, ${query})`))
        .limit(limits.sections * 2),
      listSections(actor),
      db
        .select({
          id: courses.id,
          slug: courses.slug,
          title: courses.title,
          description: courses.description,
          published: courses.published,
          section: { slug: sections.slug, title: sections.title },
        })
        .from(courses)
        .innerJoin(sections, eq(courses.sectionId, sections.id))
        .where(and(sql`${courses.searchVector} @@ ${query}`, visibleCourse))
        .orderBy(desc(sql`ts_rank(${courses.searchVector}, ${query})`))
        .limit(limits.courses * 2),
      db
        .select({
          id: lessons.id,
          slug: lessons.slug,
          title: lessons.title,
          published: lessons.published,
          freePreview: lessons.freePreview,
          titleHit: titleMatches(lessons.title, query),
          snippet: headline(lessons.content, query),
          course: {
            id: courses.id,
            slug: courses.slug,
            title: courses.title,
            published: courses.published,
          },
          sectionSlug: sections.slug,
        })
        .from(lessons)
        .innerJoin(courses, eq(lessons.courseId, courses.id))
        .innerJoin(sections, eq(courses.sectionId, sections.id))
        .where(
          and(
            sql`${lessons.searchVector} @@ ${query}`,
            isAdmin || assigned.size > 0
              ? visibleCourse
              : and(eq(courses.published, true), eq(lessons.published, true)),
          ),
        )
        .orderBy(desc(sql`ts_rank(${lessons.searchVector}, ${query})`))
        .limit(limits.lessons * 2),
      db
        .select({
          id: posts.id,
          title: posts.title,
          status: posts.status,
          hiddenAt: posts.hiddenAt,
          authorId: posts.authorId,
          author: users.name,
          titleHit: titleMatches(posts.title, query),
          snippet: headline(posts.body, query),
        })
        .from(posts)
        .innerJoin(users, eq(posts.authorId, users.id))
        .where(
          and(
            sql`${posts.searchVector} @@ ${query}`,
            eq(posts.status, "PUBLISHED"),
            isNull(posts.hiddenAt),
          ),
        )
        .orderBy(desc(sql`ts_rank(${posts.searchVector}, ${query})`))
        .limit(limits.posts * 2),
    ]);

  const visibleSectionIds = new Set(visibleSections.map((s) => s.id));
  const signedIn = actor !== null;

  return {
    query: q,
    sections: sectionRows
      .filter((section) => visibleSectionIds.has(section.id))
      .slice(0, limits.sections)
      .map(({ slug, title, titleAr, description }) => ({
        slug,
        title,
        titleAr,
        description: shorten(description),
      })),
    courses: courseRows
      .filter((course) => canViewCourse(actor, course, assigned))
      .slice(0, limits.courses)
      .map((course) => ({
        slug: course.slug,
        title: course.title,
        sectionSlug: course.section.slug,
        sectionTitle: course.section.title,
        description: shorten(course.description),
      })),
    lessons: lessonRows
      .filter((lesson) => canViewLesson(actor, lesson.course, lesson, assigned))
      // Gesperrter Text: nur Treffer im Titel zählen, kein Ausschnitt.
      .filter((lesson) => canReadFullLesson(actor, lesson) || lesson.titleHit)
      .slice(0, limits.lessons)
      .map((lesson) => ({
        slug: lesson.slug,
        title: lesson.title,
        courseSlug: lesson.course.slug,
        courseTitle: lesson.course.title,
        sectionSlug: lesson.sectionSlug,
        freePreview: lesson.freePreview,
        snippet: canReadFullLesson(actor, lesson)
          ? cleanSnippet(lesson.snippet)
          : null,
      })),
    posts: postRows
      .filter((post) => isPublicPost(post))
      // Besucher sehen von Beiträgen nur die Vorschau (Titel, Lehrer).
      .filter((post) => signedIn || post.titleHit)
      .slice(0, limits.posts)
      .map((post) => ({
        id: post.id,
        title: post.title,
        author: post.author,
        snippet: signedIn ? cleanSnippet(post.snippet) : null,
      })),
  };
}
