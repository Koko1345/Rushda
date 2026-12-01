"use client";

import { useOptimistic, useState, useTransition } from "react";
import {
  setBookmarkAction,
  setFollowAction,
  setHelpfulAction,
} from "@/app/actions/posts";
import { buttonStyles } from "@/components/button";
import { Icon } from "@/components/ui/icon";

// "Hilfreich", "Merken" und "Folgen" – sofortige Anzeige (optimistisch),
// gespeichert im Hintergrund; bei Fehler springt die Anzeige zurück.

const pillClass =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition";

export function PostActions({
  postId,
  helpfulCount,
  helpfulByMe,
  bookmarkedByMe,
}: {
  postId: string;
  helpfulCount: number;
  helpfulByMe: boolean;
  bookmarkedByMe: boolean;
}) {
  // Bestätigter Zustand (vom Server) – die optimistische Anzeige baut darauf
  // auf und fällt nach der Aktion auf ihn zurück.
  const [confirmedHelpful, setConfirmedHelpful] = useState(helpfulByMe);
  const [confirmedBookmark, setConfirmedBookmark] = useState(bookmarkedByMe);
  const [helpful, setHelpful] = useOptimistic(confirmedHelpful);
  const [bookmarked, setBookmarked] = useOptimistic(confirmedBookmark);
  // Zahl der anderen, die "Hilfreich" fanden – die eigene Stimme kommt dazu.
  const others = helpfulCount - (helpfulByMe ? 1 : 0);
  const [error, setError] = useState<string>();
  // `pending`: Eine Änderung ist noch nicht vom Server bestätigt (aria-busy).
  const [pending, startTransition] = useTransition();

  function toggleHelpful() {
    const next = !helpful;
    setError(undefined);
    startTransition(async () => {
      setHelpful(next);
      const result = await setHelpfulAction(postId, next);
      if (result.message) setError(result.message);
      else setConfirmedHelpful(next);
    });
  }

  function toggleBookmark() {
    const next = !bookmarked;
    setError(undefined);
    startTransition(async () => {
      setBookmarked(next);
      const result = await setBookmarkAction(postId, next);
      if (result.message) setError(result.message);
      else setConfirmedBookmark(next);
    });
  }

  return (
    <div
      role="group"
      aria-label="Reaktionen"
      aria-busy={pending}
      className="flex flex-wrap items-center gap-2"
    >
      <button
        type="button"
        onClick={toggleHelpful}
        aria-pressed={helpful}
        className={`${pillClass} ${
          helpful
            ? "bg-brand-soft text-brand"
            : "text-ink-muted hover:bg-surface-muted hover:text-ink"
        }`}
      >
        <Icon name="sparkle" className="h-4 w-4" />
        Hilfreich
        <span className="tabular-nums">{others + (helpful ? 1 : 0)}</span>
      </button>
      <button
        type="button"
        onClick={toggleBookmark}
        aria-pressed={bookmarked}
        className={`${pillClass} ${
          bookmarked
            ? "bg-accent-soft text-accent"
            : "text-ink-muted hover:bg-surface-muted hover:text-ink"
        }`}
      >
        <Icon name="book" className="h-4 w-4" />
        {bookmarked ? "Gemerkt" : "Merken"}
      </button>
      {error && (
        <span aria-live="polite" className="text-sm text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

export function FollowButton({
  slug,
  following,
}: {
  slug: string;
  following: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(following);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <span className="flex flex-col items-start gap-1">
      <button
        type="button"
        aria-pressed={optimistic}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setOptimistic(!optimistic);
            const result = await setFollowAction(slug, !optimistic);
            if (result.message) setError(result.message);
          })
        }
        className={buttonStyles(optimistic ? "secondary" : "primary")}
      >
        {optimistic ? (
          <>
            <Icon name="check" className="h-4 w-4" />
            Gefolgt
          </>
        ) : (
          "Folgen"
        )}
      </button>
      {error && (
        <span aria-live="polite" className="text-sm text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
