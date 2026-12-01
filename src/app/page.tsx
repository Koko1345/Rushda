import Link from "next/link";
import { AlphabetTeaser } from "@/components/alphabet-teaser";
import { PostCard } from "@/components/feed/post-card";
import { Dashboard } from "@/components/dashboard/dashboard";
import { PathPicker } from "@/components/home/path-picker";
import { getPageUser } from "@/server/auth/page";
import { loadHomeSections, loadMyProgress } from "@/server/page-data";
import { getGoalStatus } from "@/server/services/activity";
import { getFeed } from "@/server/services/feed";
import { getReviewCounts } from "@/server/services/review";

export default async function Home() {
  const [sections, progress, user] = await Promise.all([
    loadHomeSections(),
    loadMyProgress(),
    getPageUser(),
  ]);
  const [feed, goal, review] = await Promise.all([
    getFeed(user, { kind: "all" }),
    user ? getGoalStatus(user) : null,
    user ? getReviewCounts(user) : null,
  ]);

  return (
    <div className="flex flex-col gap-14">
      {/* Oben für alle: Logo und „Wähle deinen Weg“ mit den Bereichen. */}
      <PathPicker sections={sections} signedIn={user !== null} />

      {user && goal && review && (
        // Angemeldet: darunter die persönliche Übersicht.
        <Dashboard
          firstName={user.name.split(" ")[0] || user.name}
          courses={progress?.courses ?? []}
          goal={goal}
          review={review}
          posts={feed.posts.slice(0, 3)}
        />
      )}

      {!user && feed.posts.length > 0 && (
        <section aria-labelledby="neu-im-feed" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <p className="eyebrow">Lern-Feed</p>
              <h2 id="neu-im-feed" className="section-title">
                Neu von den Lehrern
              </h2>
            </div>
            <Link href="/entdecken" className="link text-sm">
              Alle Beiträge ansehen
            </Link>
          </div>
          <ul className="grid gap-5 lg:grid-cols-2">
            {feed.posts.slice(0, 2).map((post) => (
              <li key={post.id}>
                <PostCard post={post} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {!user && <AlphabetTeaser />}
    </div>
  );
}
