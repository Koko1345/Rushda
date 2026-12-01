import type { Metadata } from "next";
import { ProgressOverview } from "@/components/progress/my-progress";
import { PostCard } from "@/components/feed/post-card";
import { MyQuizResults } from "@/components/quiz/my-quiz-results";
import { requirePageUser } from "@/server/auth/page";
import { GoalSummary } from "@/components/learning/goal-summary";
import { accountDeletionInfo } from "@/server/services/account";
import { getGoalStatus } from "@/server/services/activity";
import { listMyNotes } from "@/server/services/notes";
import { listBookmarks } from "@/server/services/feed";
import { getMyProgress } from "@/server/services/progress";
import { listMyQuizResults } from "@/server/services/quizzes";
import { getProfile } from "@/server/services/users";
import { userRoleLabels } from "@/shared/schemas/user";
import { ChangePasswordForm } from "./change-password-form";
import { GoalForm } from "./goal-form";
import { MyNotes } from "./my-notes";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = { title: "Profil – Rushda" };

/** „Dev Student“ → „DS“ */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export default async function ProfilePage() {
  const user = await requirePageUser();
  const [profile, progress, quizResults, bookmarks, notes, deletion, goal] =
    await Promise.all([
      getProfile(user),
      getMyProgress(user),
      listMyQuizResults(user),
      listBookmarks(user),
      listMyNotes(user),
      accountDeletionInfo(user),
      getGoalStatus(user),
    ]);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
      <header className="card flex flex-wrap items-center gap-5 p-6 sm:p-8">
        <span
          aria-hidden="true"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft font-display text-2xl text-brand-strong"
        >
          {initials(profile.name)}
        </span>
        <div className="flex flex-1 flex-col gap-1">
          <p className="eyebrow">Profil</p>
          <h1 className="font-display text-3xl font-medium text-ink">
            {profile.name}
          </h1>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-muted">
            <div className="flex gap-1.5">
              <dt className="sr-only">E-Mail</dt>
              <dd>{profile.email}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Rolle:</dt>
              <dd className="text-ink">{userRoleLabels[profile.role]}</dd>
            </div>
          </dl>
        </div>
      </header>
      <section aria-labelledby="tagesziel" className="flex flex-col gap-3">
        <h2 id="tagesziel" className="section-title">
          Lernziel
        </h2>
        <GoalSummary status={goal} />
        <details className="card p-5">
          <summary className="cursor-pointer text-sm font-medium text-ink">
            Tagesziel ändern
          </summary>
          <div className="pt-4">
            <GoalForm current={goal.dailyGoal} />
          </div>
        </details>
      </section>
      <ProgressOverview courses={progress.courses} />
      <MyQuizResults results={quizResults} />
      <MyNotes notes={notes} />
      <section aria-labelledby="gemerkt" className="flex flex-col gap-3">
        <h2 id="gemerkt" className="section-title">
          Gemerkte Beiträge
        </h2>
        {bookmarks.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Noch nichts gemerkt. Unter „Entdecken“ kannst du Beiträge mit
            „Merken“ hier sammeln.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {bookmarks.map((post) => (
              <li key={post.id}>
                <PostCard post={post} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section
        aria-labelledby="sicherheit"
        className="card flex flex-col gap-4 p-6 sm:p-8"
      >
        <h2 id="sicherheit" className="section-title">
          Passwort ändern
        </h2>
        <ChangePasswordForm />
      </section>
      <section
        aria-labelledby="konto-loeschen"
        className="card flex flex-col gap-3 p-6 sm:p-8"
      >
        <h2 id="konto-loeschen" className="section-title">
          Konto löschen
        </h2>
        {deletion.canDelete ? (
          <DeleteAccountForm postCount={deletion.postCount} />
        ) : (
          <p className="text-sm text-ink-muted">
            Admin-Konten lassen sich nicht selbst löschen – so bleibt immer
            jemand, der die Seite verwalten kann.
          </p>
        )}
      </section>
    </div>
  );
}
