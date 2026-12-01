import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { buttonStyles } from "@/components/button";
import { FeedList } from "@/components/feed/feed-list";
import { FollowButton } from "@/components/feed/post-actions";
import { Avatar } from "@/components/feed/post-parts";
import { MixedText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import { StarPattern } from "@/components/ui/ornament";
import { getPageUser } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { getFeed } from "@/server/services/feed";
import { getTeacherChannel } from "@/server/services/teacher-profiles";

type Props = PageProps<"/lehrer/[slug]">;

const load = cache(async (slug: string) =>
  orNotFound(getTeacherChannel(await getPageUser(), slug)),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const channel = await load((await params).slug);
  return { title: `${channel.name} – Rushda` };
}

export default async function TeacherChannelPage({ params }: Props) {
  const { slug } = await params;
  const [channel, user] = await Promise.all([load(slug), getPageUser()]);
  const filter = { kind: "author" as const, slug: channel.slug };
  const page = await getFeed(user, filter);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
      <header className="relative flex flex-col gap-5 overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-soft sm:p-8">
        <StarPattern />
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar name={channel.name} size="lg" />
          <div className="flex min-w-0 flex-1 basis-52 flex-col gap-1">
            <p className="eyebrow">Lehrer-Kanal</p>
            <h1 className="font-display text-3xl font-medium text-ink">
              {channel.name}
            </h1>
            <p className="text-sm text-ink-muted">
              {channel.postCount === 1
                ? "1 Beitrag"
                : `${channel.postCount} Beiträge`}{" "}
              ·{" "}
              {channel.followerCount === 1
                ? "1 Follower"
                : `${channel.followerCount} Follower`}
            </p>
          </div>
          {channel.canFollow && (
            <FollowButton
              slug={channel.slug}
              following={channel.followedByMe}
            />
          )}
          {channel.isMe && (
            <Link
              href="/verwaltung/beitraege"
              className={buttonStyles("secondary")}
            >
              Kanal bearbeiten
            </Link>
          )}
          {!user && (
            <Link href="/registrieren" className={buttonStyles("primary")}>
              Registrieren und folgen
            </Link>
          )}
        </div>
        {channel.bio && (
          <p className="relative whitespace-pre-line text-ink-muted">
            <MixedText text={channel.bio} />
          </p>
        )}
        {channel.courses.length > 0 && (
          <div className="relative flex flex-col gap-2">
            <p className="text-sm font-medium text-ink">Unterrichtet</p>
            <ul className="flex flex-wrap gap-2">
              {channel.courses.map((course) => (
                <li key={course.href}>
                  <Link
                    href={course.href}
                    className="flex items-center gap-2 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-strong hover:underline"
                  >
                    <Icon name="book" className="h-4 w-4" />
                    <MixedText text={course.title} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </header>

      <section aria-labelledby="beitraege" className="flex flex-col gap-4">
        <h2 id="beitraege" className="section-title">
          Beiträge
        </h2>
        <FeedList
          initialPosts={page.posts}
          initialCursor={page.nextCursor}
          filter={filter}
          emptyText="Noch keine Beiträge."
        />
      </section>
    </div>
  );
}
