import Link from "next/link";
import { PollView } from "@/components/community/poll-view";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import { markdownExcerpt } from "@/shared/excerpt";
import type { FeedPost } from "@/shared/schemas/posts";
import { postTypeLabels } from "@/shared/schemas/posts";
import { PostActions } from "./post-actions";
import { PostHeader, PostMedia } from "./post-parts";

/**
 * Ein Beitrag im Feed. Text als kurzer Auszug (der ganze, formatierte Text
 * steht auf der Beitragsseite). Besucher sehen nur Titel, Lehrer und Bereich.
 */
export function PostCard({ post }: { post: FeedPost }) {
  const href = `/beitraege/${post.id}`;
  return (
    <article
      aria-labelledby={`beitrag-${post.id}`}
      className="card flex flex-col gap-4 p-5"
    >
      <PostHeader post={post} />
      <div className="flex flex-col gap-2">
        <h3
          id={`beitrag-${post.id}`}
          className="font-display text-xl font-medium text-ink"
        >
          <Link href={href} className="hover:text-brand">
            <MixedText text={post.title} />
          </Link>
        </h3>
        {post.full && post.body && (
          <p className="text-ink-muted">
            <MixedText text={markdownExcerpt(post.body)} />{" "}
            <Link href={href} className="link text-sm">
              Weiterlesen
            </Link>
          </p>
        )}
      </div>

      {post.full && post.poll && <PollView postId={post.id} poll={post.poll} />}

      {post.full ? (
        <PostMedia post={post} />
      ) : (
        post.type !== "TEXT" && (
          <Link
            href="/registrieren"
            className="flex items-center gap-3 rounded-xl bg-surface-muted p-4 text-sm text-ink-muted hover:text-ink"
          >
            <Icon name="lock" className="h-5 w-5 text-accent" />
            {postTypeLabels[post.type]} – mit kostenlosem Konto ansehen
          </Link>
        )
      )}

      {post.lesson && (
        <Link
          href={post.lesson.href}
          className="flex items-center gap-2 self-start rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-strong hover:underline"
        >
          <Icon name="book" className="h-4 w-4" />
          Passt zu Lektion: <MixedText text={post.lesson.title} />
        </Link>
      )}

      {post.full && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <PostActions
            postId={post.id}
            helpfulCount={post.helpfulCount}
            helpfulByMe={post.helpfulByMe}
            bookmarkedByMe={post.bookmarkedByMe}
          />
          <Link
            href={`${href}#kommentare`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <Icon name="users" className="h-4 w-4" />
            {post.commentCount === 1
              ? "1 Frage/Kommentar"
              : `${post.commentCount} Fragen/Kommentare`}
          </Link>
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
    </article>
  );
}
