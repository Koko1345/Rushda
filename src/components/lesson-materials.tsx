import { MixedText } from "@/components/mixed-text";
import { PdfViewer } from "@/components/pdf/pdf-viewer";
import type { ViewerMaterial } from "@/shared/schemas/catalog";
import { formatBytes } from "@/shared/upload-config";

// Dateien einer Lektion: PDF-Ansicht, Audio- und Video-Player, Bilder.
// Die URLs sind kurzlebig signiert (mindestens noch 1 Stunde gültig, siehe
// storage/url-cache.ts) – nach dem Neuladen ggf. neue.

const linkClass = "text-sm font-medium text-brand underline";

function MaterialLinks({ material }: { material: ViewerMaterial }) {
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1">
      <a
        href={material.url}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        Öffnen
      </a>
      <a href={material.downloadUrl} className={linkClass}>
        Herunterladen ({formatBytes(material.sizeBytes)})
      </a>
    </span>
  );
}

function MaterialView({ material }: { material: ViewerMaterial }) {
  switch (material.type) {
    case "PDF":
      // Seiten als Blätter (pdf.js). Klappt das Laden nicht, erscheint ein
      // Hinweis – "Öffnen" und "Herunterladen" stehen ohnehin daneben.
      return (
        <PdfViewer
          url={material.url}
          title={material.title}
          fallback={
            <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-ink-muted">
              Die PDF-Datei kann hier nicht angezeigt werden – bitte über
              „Öffnen“ oder „Herunterladen“ ansehen.
            </p>
          }
        />
      );
    case "AUDIO":
      return (
        <audio
          controls
          preload="metadata"
          src={material.url}
          className="w-full"
          aria-label={material.title}
        />
      );
    case "VIDEO":
      return (
        <video
          controls
          playsInline
          preload="metadata"
          src={material.url}
          className="w-full rounded bg-ink"
          aria-label={material.title}
        />
      );
    case "IMAGE":
      return (
        // Signierte URLs ändern sich ständig – next/image lohnt sich hier nicht.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={material.url}
          alt={material.title}
          loading="lazy"
          className="max-h-[70vh] w-auto rounded"
        />
      );
    default:
      return null;
  }
}

export function LessonMaterials({
  materials,
}: {
  materials: ViewerMaterial[];
}) {
  if (materials.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="dateien" className="flex flex-col gap-4">
      <h2 id="dateien" className="section-title">
        Dateien
      </h2>
      <ul className="flex flex-col gap-6">
        {materials.map((material) => (
          <li key={material.id} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-medium">
                <MixedText text={material.title} />
              </h3>
              <MaterialLinks material={material} />
            </div>
            <MaterialView material={material} />
          </li>
        ))}
      </ul>
    </section>
  );
}
