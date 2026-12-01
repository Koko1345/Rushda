import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import {
  deletePostAction,
  setPostHiddenAction,
  setPostPublishedAction,
  updatePostAction,
} from "@/app/actions/posts";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteButton } from "@/components/delete-button";
import { requirePageRole } from "@/server/auth/page";
import { orNotFound } from "@/server/page-data";
import { getPostForEditor, listPostTargets } from "@/server/services/posts";
import { PublishToggle } from "../../publish-toggle";
import { HideForm } from "../hide-form";
import { PostForm } from "../post-form";
import { PollEditor } from "../poll-editor";
import { PostMediaManager } from "../post-media";

type Props = PageProps<"/verwaltung/beitraege/[id]">;

const load = cache(async (id: string) => {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  return orNotFound(getPostForEditor(user, id));
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await load((await params).id);
  return { title: `${post.title} bearbeiten – Rushda` };
}

export default async function EditPostPage({ params }: Props) {
  const post = await load((await params).id);
  const targets = await listPostTargets(
    await requirePageRole(["ADMIN", "TEACHER"]),
  );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Beiträge", href: "/verwaltung/beitraege" },
          { label: post.title, href: `/verwaltung/beitraege/${post.id}` },
        ]}
      />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          Beitrag bearbeiten
        </h1>
        <Link href={`/beitraege/${post.id}`} className="link text-sm">
          Beitrag ansehen
        </Link>
      </header>

      <div className="card flex flex-col gap-3 p-4">
        <PublishToggle
          published={post.status === "PUBLISHED"}
          action={setPostPublishedAction.bind(null, post.id)}
        />
        <p className="text-xs text-ink-subtle">
          Veröffentlichte Beiträge sind sofort für alle Angemeldeten sichtbar.
        </p>
        {post.hidden && (
          <p className="rounded-xl bg-warning-soft p-3 text-sm text-warning">
            Von der Moderation ausgeblendet
            {post.hiddenReason ? `: ${post.hiddenReason}` : "."} Nur du und
            Administratoren sehen ihn.
          </p>
        )}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-medium text-ink">Medium</h2>
        <PostMediaManager postId={post.id} media={post.media} />
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">
          Frage der Woche
        </h2>
        <PollEditor
          postId={post.id}
          initial={post.poll}
          answerCount={post.pollAnswerCount}
        />
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">Inhalt</h2>
        <PostForm
          action={updatePostAction.bind(null, post.id)}
          targets={targets}
          defaults={post}
          submitLabel="Speichern"
        />
      </section>

      {post.isAdmin && (
        <section className="flex flex-col gap-3 border-t border-line pt-6">
          <h2 className="font-display text-xl font-medium text-ink">
            Moderation
          </h2>
          <HideForm
            hidden={post.hidden}
            action={setPostHiddenAction.bind(null, post.id)}
          />
        </section>
      )}

      <section className="flex flex-col gap-2 border-t border-line pt-6">
        <h2 className="font-display text-xl font-medium text-ink">
          Beitrag löschen
        </h2>
        <DeleteButton
          action={deletePostAction.bind(null, post.id)}
          label="Beitrag löschen"
          confirmText={`Beitrag „${post.title}“ wirklich löschen? Auch das Medium wird gelöscht.`}
        />
      </section>
    </div>
  );
}
