import Link from "next/link";
import { MixedText } from "@/components/mixed-text";
import type { MyNote } from "@/shared/schemas/notes";

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeZone: "Europe/Berlin",
});

/** Kurzer Anfang der Notiz für die Liste. */
function preview(body: string) {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > 160 ? `${flat.slice(0, 160)} …` : flat;
}

/** Profil → „Meine Notizen“: zuletzt bearbeitete zuerst, mit Weg zur Lektion. */
export function MyNotes({ notes }: { notes: MyNote[] }) {
  return (
    <section aria-labelledby="notizen" className="flex flex-col gap-3">
      <h2 id="notizen" className="section-title">
        Meine Notizen
      </h2>
      {notes.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Noch keine Notizen. Unter jeder Lektion kannst du dir aufschreiben,
          was du dir merken möchtest – nur du siehst es.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {notes.map((note) => (
            <li key={note.lesson.id}>
              <Link
                href={`/bereiche/${note.section.slug}/${note.course.slug}/${note.lesson.slug}#meine-notizen`}
                className="card-link flex h-full flex-col gap-1.5 p-4"
              >
                <span className="text-xs text-ink-subtle">
                  <MixedText text={note.course.title} /> ·{" "}
                  {dateFormat.format(new Date(note.updatedAt))}
                </span>
                <span className="font-medium text-ink">
                  <MixedText text={note.lesson.title} />
                </span>
                <span className="text-sm text-ink-muted">
                  <MixedText text={preview(note.body)} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
