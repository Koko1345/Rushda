import type { Metadata } from "next";
import Link from "next/link";
import { updateMyBioAction } from "@/app/actions/posts";
import { Badge } from "@/components/badge";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { buttonStyles } from "@/components/button";
import { formatPostDate } from "@/components/feed/post-parts";
import { MixedText } from "@/components/mixed-text";
import { requirePageRole } from "@/server/auth/page";
import { listPostsForEditor } from "@/server/services/posts";
import { getMyTeacherProfile } from "@/server/services/teacher-profiles";
import { postTypeLabels, type PostType } from "@/shared/schemas/posts";
import { BioForm } from "./bio-form";

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN", "TEACHER"]);
  return { title: "Beiträge – Verwaltung – Rushda" };
}

export default async function PostsAdminPage() {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const [items, profile] = await Promise.all([
    listPostsForEditor(user),
    getMyTeacherProfile(user),
  ]);
  const isAdmin = user.role === "ADMIN";
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Beiträge", href: "/verwaltung/beitraege" },
        ]}
      />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          {isAdmin ? "Beiträge (alle)" : "Meine Beiträge"}
        </h1>
        <Link
          href="/verwaltung/beitraege/neu"
          className={buttonStyles("primary")}
        >
          Neuer Beitrag
        </Link>
      </header>

      {items.length === 0 ? (
        <p className="card p-6 text-ink-muted">
          Noch keine Beiträge. Teile eine kurze Erklärung, ein Video oder einen
          Hinweis zu deinen Leveln.
        </p>
      ) : (
        <ul
          aria-label="Beiträge"
          className="card flex flex-col divide-y divide-line overflow-hidden"
        >
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/verwaltung/beitraege/${item.id}`}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 p-4 hover:bg-surface-muted sm:px-5"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium text-ink">
                    <MixedText text={item.title} />
                  </span>
                  <span className="text-sm text-ink-subtle">
                    {postTypeLabels[item.type as PostType]} · {item.section}
                    {isAdmin && ` · ${item.author}`}
                    {item.publishedAt &&
                      ` · ${formatPostDate(item.publishedAt.toISOString())}`}
                  </span>
                </span>
                {item.hidden && <Badge tone="draft">Ausgeblendet</Badge>}
                <Badge
                  tone={item.status === "PUBLISHED" ? "preview" : "neutral"}
                >
                  {item.status === "PUBLISHED" ? "Veröffentlicht" : "Entwurf"}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-3 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">
          Mein Kanal
        </h2>
        <p className="text-sm text-ink-muted">
          Dein Kanal:{" "}
          <Link href={`/lehrer/${profile.slug}`} className="link">
            /lehrer/{profile.slug}
          </Link>
        </p>
        <BioForm action={updateMyBioAction} defaultBio={profile.bio} />
      </section>
    </div>
  );
}
