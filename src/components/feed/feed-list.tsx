"use client";

import { useState, useTransition } from "react";
import { loadMoreFeedAction } from "@/app/actions/posts";
import { Button } from "@/components/button";
import type { FeedFilter, FeedPost } from "@/shared/schemas/posts";
import { PostCard } from "./post-card";

/** Beitragsliste mit "Mehr laden" (Cursor statt Seitenzahl). */
export function FeedList({
  initialPosts,
  initialCursor,
  filter,
  emptyText,
}: {
  initialPosts: FeedPost[];
  initialCursor: string | null;
  filter: FeedFilter;
  emptyText: string;
}) {
  const [posts, setPosts] = useState(initialPosts);
  const [cursor, setCursor] = useState(initialCursor);
  const [pending, startTransition] = useTransition();

  if (posts.length === 0) {
    return <p className="card p-6 text-center text-ink-muted">{emptyText}</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      <ul aria-label="Beiträge" className="flex flex-col gap-5">
        {posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
      {cursor && (
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          className="self-center"
          onClick={() =>
            startTransition(async () => {
              const page = await loadMoreFeedAction(filter, cursor);
              setPosts((current) => [
                ...current,
                // Doppelte vermeiden (falls sich der Feed inzwischen änderte).
                ...page.posts.filter(
                  (p) => !current.some((c) => c.id === p.id),
                ),
              ]);
              setCursor(page.nextCursor);
            })
          }
        >
          {pending ? "Wird geladen …" : "Mehr laden"}
        </Button>
      )}
    </div>
  );
}
