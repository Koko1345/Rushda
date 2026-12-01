import Link from "next/link";
import type { FeedPost } from "@/shared/schemas/posts";

// Kleine, gemeinsame Teile für Beiträge (ohne Client-Code – überall nutzbar).

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  // Feste Zeitzone: Server und Browser zeigen dasselbe Datum (sonst
  // Hydration-Fehler, wenn sie in verschiedenen Zeitzonen laufen).
  timeZone: "Europe/Berlin",
});

export function formatPostDate(iso: string) {
  return dateFormat.format(new Date(iso));
}

/** „Lehrerin Amina“ → „LA“ */
export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export function Avatar({
  name,
  size = "md",
}: {
  name: string;
  size?: "md" | "lg";
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-display text-brand-strong ${
        size === "lg" ? "h-20 w-20 text-3xl" : "h-10 w-10 text-sm"
      }`}
    >
      {initials(name)}
    </span>
  );
}

/** Kopf eines Beitrags: Lehrer, Datum, Bereich. */
export function PostHeader({ post }: { post: FeedPost }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={post.author.name} />
      <div className="flex min-w-0 flex-col">
        <Link
          href={`/lehrer/${post.author.slug}`}
          className="truncate font-medium text-ink hover:text-brand"
        >
          {post.author.name}
        </Link>
        <span className="text-xs text-ink-subtle">
          {formatPostDate(post.publishedAt)}
        </span>
      </div>
      <Link
        href={`/entdecken?bereich=${post.section.slug}`}
        className="ms-auto shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent hover:underline"
      >
        {post.section.title}
      </Link>
    </div>
  );
}

/** Video, Bild oder Audio eines Beitrags. */
export function PostMedia({ post }: { post: FeedPost }) {
  if (!post.media) return null;
  const { url, mimeType } = post.media;
  if (mimeType.startsWith("video/")) {
    return (
      <video
        controls
        playsInline
        preload="metadata"
        src={url}
        aria-label={`Video: ${post.title}`}
        className="aspect-video w-full rounded-xl bg-ink"
      />
    );
  }
  if (mimeType.startsWith("image/")) {
    return (
      // Signierte URLs ändern sich – next/image lohnt sich hier nicht.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={post.title}
        loading="lazy"
        className="max-h-[70vh] w-full rounded-xl object-contain"
      />
    );
  }
  return (
    <audio
      controls
      preload="metadata"
      src={url}
      aria-label={`Audio: ${post.title}`}
      className="w-full"
    />
  );
}
