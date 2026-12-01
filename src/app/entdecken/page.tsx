import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles } from "@/components/button";
import { FeedList } from "@/components/feed/feed-list";
import { StarPattern } from "@/components/ui/ornament";
import { getPageUser } from "@/server/auth/page";
import { loadSections } from "@/server/page-data";
import { getFeed } from "@/server/services/feed";
import type { FeedFilter } from "@/shared/schemas/posts";

export const metadata: Metadata = {
  title: "Entdecken – Rushda",
  description: "Kurze Beiträge, Videos und Erklärungen der Lehrer.",
};

type Props = PageProps<"/entdecken">;

export default async function DiscoverPage({ searchParams }: Props) {
  const { gefolgt, bereich } = await searchParams;
  const [user, sections] = await Promise.all([getPageUser(), loadSections()]);
  const filter: FeedFilter =
    gefolgt !== undefined && user
      ? { kind: "following" }
      : typeof bereich === "string" && bereich !== ""
        ? { kind: "section", slug: bereich }
        : { kind: "all" };
  const page = await getFeed(user, filter);

  const pill = (active: boolean) =>
    `inline-flex min-h-9 items-center rounded-full border px-4 text-sm font-medium transition ${
      active
        ? "border-brand-fill bg-brand-fill text-on-brand-fill"
        : "border-line-strong bg-surface text-ink-muted hover:text-ink"
    }`;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="eyebrow">Lern-Feed</p>
        <h1 className="page-title">Entdecken</h1>
        <p className="text-ink-muted">
          Kurze Erklärungen, Videos und Hinweise der Lehrer – passend zu den
          Kursen.
        </p>
      </header>

      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        <Link href="/entdecken" className={pill(filter.kind === "all")}>
          Alle
        </Link>
        {user && (
          <Link
            href="/entdecken?gefolgt"
            className={pill(filter.kind === "following")}
          >
            Gefolgt
          </Link>
        )}
        {sections.map((section) => (
          <Link
            key={section.id}
            href={`/entdecken?bereich=${section.slug}`}
            className={pill(
              filter.kind === "section" && filter.slug === section.slug,
            )}
          >
            {section.title}
          </Link>
        ))}
      </nav>

      {page.teaser && (
        <aside className="relative flex flex-col items-start gap-3 overflow-hidden rounded-3xl border border-brand/20 bg-brand-soft p-6">
          <StarPattern />
          <p className="relative font-display text-xl text-ink">
            Sieh dir alle Beiträge an – kostenlos
          </p>
          <p className="relative text-ink-muted">
            Hier siehst du eine Vorschau. Mit einem Konto bekommst du Videos und
            Texte der Lehrer, kannst ihnen folgen und Beiträge merken.
          </p>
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

      <FeedList
        // Neuer Schlüssel je Filter: die Liste beginnt neu.
        key={JSON.stringify(filter)}
        initialPosts={page.posts}
        initialCursor={page.nextCursor}
        filter={filter}
        emptyText={
          filter.kind === "following"
            ? "Du folgst noch keinem Lehrer – oder sie haben noch nichts veröffentlicht."
            : "Hier gibt es noch keine Beiträge."
        }
      />
    </div>
  );
}
