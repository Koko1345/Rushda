import type { Metadata } from "next";
import { deletePronunciationAction } from "@/app/actions/pronunciations";
import { AudioButton } from "@/components/audio/audio-button";
import { Badge } from "@/components/badge";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteButton } from "@/components/delete-button";
import { ArabicText } from "@/components/mixed-text";
import { requirePageRole } from "@/server/auth/page";
import {
  listMissingPronunciations,
  listPronunciations,
  listPronunciationTargets,
} from "@/server/services/pronunciations";
import { BulkPronunciationUpload } from "./bulk-upload";
import { formatBytes } from "@/shared/upload-config";
import {
  PronunciationFileButton,
  PronunciationUploadForm,
  SavedAnnouncer,
} from "./pronunciation-upload";

// Titel erst nach der Rechteprüfung (sonst verrät der Browser-Tab die Seite).
export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN", "TEACHER"]);
  return { title: "Aussprache-Bibliothek – Rushda" };
}

export default async function PronunciationsPage() {
  const user = await requirePageRole(["ADMIN", "TEACHER"]);
  const isAdmin = user.role === "ADMIN";
  const [recordings, missing, targets] = await Promise.all([
    listPronunciations(user),
    listMissingPronunciations(user),
    // Nur der Admin lädt hoch – nur er braucht die Zuordnungs-Ziele.
    isAdmin ? listPronunciationTargets(user) : null,
  ]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Aussprache", href: "/verwaltung/aussprache" },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
          Aussprache-Bibliothek
        </h1>
        <p className="text-sm text-ink-muted">
          Eine Aufnahme je arabischem Text (Buchstabe, Silbe oder Wort). Sie
          wird überall abgespielt, wo der Text vorkommt – in der
          Buchstaben-Übersicht und in allen Übungen.
          {!isAdmin &&
            " Aufnahmen hochladen kann nur ein Administrator – hier siehst du, was noch fehlt."}
        </p>
      </header>

      {isAdmin && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-medium text-ink">
            Neue Aufnahme
          </h2>
          <PronunciationUploadForm />
        </section>
      )}

      {isAdmin && targets && (
        <section aria-labelledby="mehrere" className="flex flex-col gap-3">
          <h2
            id="mehrere"
            className="font-display text-xl font-medium text-ink"
          >
            Mehrere Aufnahmen hochladen
          </h2>
          <BulkPronunciationUpload targets={targets} />
        </section>
      )}

      <section aria-labelledby="fehlt" className="flex flex-col gap-3">
        <h2 id="fehlt" className="font-display text-xl font-medium text-ink">
          Fehlt noch ({missing.length})
        </h2>
        {isAdmin && <SavedAnnouncer />}
        {missing.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Für alle Texte gibt es eine Aufnahme.
          </p>
        ) : (
          <ul
            aria-label="Fehlende Aufnahmen"
            className="flex flex-col divide-y divide-line rounded-2xl border border-line"
          >
            {missing.map((item) => (
              <li
                key={item.text}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2"
              >
                <ArabicText size="lg">{item.text}</ArabicText>
                <span className="flex-1 text-sm text-ink-subtle">
                  {item.usedIn.join(" · ")}
                </span>
                {isAdmin && (
                  <PronunciationFileButton
                    text={item.text}
                    label="Aufnahme hochladen"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="vorhanden" className="flex flex-col gap-3">
        <h2
          id="vorhanden"
          className="font-display text-xl font-medium text-ink"
        >
          Vorhanden ({recordings.length})
        </h2>
        {recordings.length === 0 ? (
          <p className="text-sm text-ink-muted">Noch keine Aufnahmen.</p>
        ) : (
          <ul
            aria-label="Vorhandene Aufnahmen"
            className="flex flex-col divide-y divide-line rounded-2xl border border-line"
          >
            {recordings.map((recording) => (
              <li
                key={recording.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2"
              >
                <AudioButton
                  src={recording.url}
                  label={`Aufnahme ${recording.text} anhören`}
                  size="sm"
                />
                <ArabicText size="lg">{recording.text}</ArabicText>
                <span className="flex flex-1 items-center gap-2 text-sm text-ink-subtle">
                  {formatBytes(recording.sizeBytes)}
                  {recording.isPlaceholder && (
                    <Badge tone="draft">Platzhalter-Ton</Badge>
                  )}
                </span>
                {isAdmin && (
                  <span className="flex flex-wrap items-start gap-2">
                    <PronunciationFileButton
                      text={recording.text}
                      label="Ersetzen"
                    />
                    <DeleteButton
                      action={deletePronunciationAction.bind(
                        null,
                        recording.id,
                      )}
                      label="Löschen"
                      confirmText={`Aufnahme „${recording.text}“ wirklich löschen?`}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
