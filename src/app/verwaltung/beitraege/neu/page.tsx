import type { Metadata } from "next";
import { createPostAction } from "@/app/actions/posts";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { requirePageRole } from "@/server/auth/page";
import { listPostTargets } from "@/server/services/posts";
import { PostForm } from "../post-form";

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN", "TEACHER"]);
  return { title: "Neuer Beitrag – Rushda" };
}

export default async function NewPostPage() {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const targets = await listPostTargets(user);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Beiträge", href: "/verwaltung/beitraege" },
          { label: "Neuer Beitrag", href: "/verwaltung/beitraege/neu" },
        ]}
      />
      <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
        Neuer Beitrag
      </h1>
      {targets.length === 0 ? (
        <p className="card p-6 text-ink-muted">
          Du kannst noch nicht veröffentlichen: Lehrer posten in Bereichen, in
          denen sie ein Level betreuen. Ein Administrator kann dich einem Level
          zuweisen.
        </p>
      ) : (
        <>
          <p className="text-sm text-ink-muted">
            Der Beitrag wird zuerst als Entwurf gespeichert. Danach kannst du
            ein Video, Bild oder Audio oder eine „Frage der Woche“ hinzufügen
            und ihn veröffentlichen.
          </p>
          <PostForm
            action={createPostAction}
            targets={targets}
            submitLabel="Entwurf speichern"
          />
        </>
      )}
    </div>
  );
}
