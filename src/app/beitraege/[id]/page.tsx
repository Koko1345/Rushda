import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { Badge } from "@/components/badge";
import { buttonStyles } from "@/components/button";
import { CommentThreadView } from "@/components/community/comment-thread";
import { PollView } from "@/components/community/poll-view";
import { ReportButton } from "@/components/community/report-button";
import { PostActions } from "@/components/feed/post-actions";
import { PostHeader, PostMedia } from "@/components/feed/post-parts";
import { Markdown } from "@/components/markdown/markdown";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import { getPageUser } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { listComments } from "@/server/services/comments";
import { getPost } from "@/server/services/feed";

type Props = PageProps<"/beitraege/[id]">;

const load = cache(async (id: string) =>
  orNotFound(getPost(await getPageUser(), id)),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await load((await params).id);
  return { title: `${post.title} – ${post.author.name} – Rushda` };
}

export default async function PostPage({ params }: Props) {
  const post = await load((await params).id);
  const thread = await listComments(await getPageUser(), post.id);
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Link href="/entdecken" className="link self-start text-sm">
        ← Entdecken
      </Link>
      <div className="paper flex flex-col gap-5">
        <PostHeader post={post} />
        {(post.hidden || post.canEdit) && (
          <div className="flex flex-wrap items-center gap-2">
            {post.hidden && <Badge tone="draft">Ausgeblendet</Badge>}
            {post.canEdit && (
              <Link
                href={`/verwaltung/beitraege/${post.id}`}
                className="link ms-auto text-sm"
              >
                Bearbeiten
              </Link>
            )}
          </div>
        )}
        <h1 className="font-display text-3xl font-medium text-ink">
          <MixedText text={post.title} />
        </h1>
        {post.full ? (
          <>
            <PostMedia post={post} />
            {post.poll && <PollView postId={post.id} poll={post.poll} />}
            {post.body && <Markdown>{post.body}</Markdown>}
            {post.lesson && (
              <Link
                href={post.lesson.href}
                className="flex items-center gap-2 self-start rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-strong hover:underline"
              >
                <Icon name="book" className="h-4 w-4" />
                Passt zu Lektion: <MixedText text={post.lesson.title} />
              </Link>
            )}
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <PostActions
                postId={post.id}
                helpfulCount={post.helpfulCount}
                helpfulByMe={post.helpfulByMe}
                bookmarkedByMe={post.bookmarkedByMe}
              />
              {!post.canEdit && (
                <span className="ms-auto">
                  <ReportButton
                    kind="post"
                    id={post.id}
                    label="Beitrag melden"
                  />
                </span>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-2xl bg-brand-soft p-5">
            <p className="text-ink">
              Den ganzen Beitrag siehst du mit einem kostenlosen Konto.
            </p>
            <Link href="/registrieren" className={buttonStyles("primary")}>
              Kostenlos registrieren
            </Link>
          </div>
        )}
      </div>
      <section
        id="kommentare"
        aria-labelledby="kommentare-titel"
        className="flex scroll-mt-24 flex-col gap-4"
      >
        <h2 id="kommentare-titel" className="section-title">
          Fragen und Kommentare
          {post.commentCount > 0 && (
            <span className="ms-2 text-base text-ink-subtle">
              ({post.commentCount})
            </span>
          )}
        </h2>
        {post.full ? (
          <CommentThreadView postId={post.id} thread={thread} />
        ) : (
          <p className="card p-5 text-ink-muted">
            <Link href="/anmelden" className="link">
              Melde dich an
            </Link>
            , um Fragen zu lesen und zu stellen.
          </p>
        )}
      </section>

      <p className="text-sm text-ink-muted">
        Mehr von{" "}
        <Link href={`/lehrer/${post.author.slug}`} className="link">
          {post.author.name}
        </Link>
      </p>
    </article>
  );
}
