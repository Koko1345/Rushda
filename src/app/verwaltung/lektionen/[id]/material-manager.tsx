"use client";

import { useRef, useState, useTransition } from "react";
import {
  completeUploadAction,
  deleteMaterialAction,
  renameMaterialAction,
  reorderMaterialsAction,
  requestUploadAction,
} from "@/app/actions/materials";
import { Button } from "@/components/button";
import { SortableList } from "@/components/sortable-list";
import { putWithProgress } from "@/components/upload/put-with-progress";
import {
  acceptAttribute,
  checkDeclaredFile,
  formatBytes,
  type MaterialType,
  uploadRules,
} from "@/shared/upload-config";

type Material = {
  id: string;
  type: MaterialType;
  title: string;
  sizeBytes: number;
};

type UploadRow = {
  key: string;
  name: string;
  progress: number;
  status: "wartet" | "lädt hoch" | "wird geprüft" | "fertig" | "fehler";
  message?: string;
};

const typeLabels: Record<MaterialType, string> = {
  PDF: "PDF",
  AUDIO: "Audio",
  VIDEO: "Video",
  IMAGE: "Bild",
  OTHER: "Datei",
};

export function MaterialManager({
  lessonId,
  materials,
}: {
  lessonId: string;
  materials: Material[];
}) {
  const [uploads, setUploads] = useState<UploadRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (key: string, change: Partial<UploadRow>) =>
    setUploads((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );

  async function uploadFiles(files: File[]) {
    const rows = files.map((file, index) => ({
      key: `${Date.now()}-${index}`,
      name: file.name,
      progress: 0,
      status: "wartet" as const,
    }));
    setUploads(rows);
    setBusy(true);

    // Nacheinander hochladen – schont die Verbindung bei großen Videos.
    for (const [index, file] of files.entries()) {
      const key = rows[index]!.key;
      // Vorab im Browser prüfen (bequem) – verbindlich prüft der Server.
      const check = checkDeclaredFile({ mimeType: file.type, size: file.size });
      if (!check.ok) {
        update(key, { status: "fehler", message: check.message });
        continue;
      }
      try {
        const request = await requestUploadAction(lessonId, {
          filename: file.name,
          mimeType: file.type,
          size: file.size,
        });
        if (!request.ok) {
          update(key, { status: "fehler", message: request.message });
          continue;
        }
        update(key, { status: "lädt hoch" });
        await putWithProgress(
          request.uploadUrl,
          file,
          request.contentType,
          (progress) => update(key, { progress }),
        );
        update(key, { status: "wird geprüft", progress: 100 });
        const result = await completeUploadAction(request.ticket);
        update(
          key,
          result.message
            ? { status: "fehler", message: result.message }
            : { status: "fertig" },
        );
      } catch (error) {
        update(key, {
          status: "fehler",
          message:
            error instanceof Error ? error.message : "Unbekannter Fehler.",
        });
      }
    }
    setBusy(false);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function runAction(action: () => Promise<{ message?: string }>) {
    setActionError(undefined);
    startTransition(async () => {
      const result = await action();
      if (result.message) {
        setActionError(result.message);
      }
    });
  }

  const items = materials.map((material) => ({
    id: material.id,
    title: material.title,
    meta: `${typeLabels[material.type]} · ${formatBytes(material.sizeBytes)}`,
  }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-line-strong p-4">
        <label htmlFor="material-upload" className="text-sm font-medium">
          Dateien hinzufügen
        </label>
        <input
          ref={inputRef}
          id="material-upload"
          type="file"
          multiple
          accept={acceptAttribute}
          disabled={busy}
          aria-describedby="material-upload-hint"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            if (files.length > 0) {
              void uploadFiles(files);
            }
          }}
          className="text-sm file:me-3 file:rounded-xl file:border-0 file:bg-brand-fill file:px-3 file:py-2 file:text-on-brand-fill"
        />
        <p id="material-upload-hint" className="text-xs text-ink-subtle">
          {Object.values(uploadRules)
            .map((rule) => `${rule.label} bis ${formatBytes(rule.maxBytes)}`)
            .join(" · ")}
        </p>

        {uploads.length > 0 && (
          <ul aria-live="polite" className="flex flex-col gap-2">
            {uploads.map((row) => (
              <li key={row.key} className="flex flex-col gap-1 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="break-all">{row.name}</span>
                  <span
                    className={
                      row.status === "fehler"
                        ? "text-danger"
                        : row.status === "fertig"
                          ? "text-brand"
                          : "text-ink-subtle"
                    }
                  >
                    {row.status === "lädt hoch"
                      ? `${row.progress} %`
                      : row.status}
                  </span>
                </div>
                {(row.status === "lädt hoch" ||
                  row.status === "wird geprüft") && (
                  <progress
                    value={row.progress}
                    max={100}
                    aria-label={`Fortschritt ${row.name}`}
                    className="h-2 w-full accent-[var(--brand-fill)]"
                  />
                )}
                {row.message && <p className="text-danger">{row.message}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">Noch keine Dateien.</p>
      ) : (
        <SortableList
          key={items.map((item) => item.id).join()}
          items={items}
          onReorder={(ids) => reorderMaterialsAction(lessonId, ids)}
          label="Dateien"
          renderActions={(item) => (
            <span className="flex gap-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-label={`„${item.title}“ umbenennen`}
                onClick={() => {
                  const title = window.prompt("Neuer Name:", item.title);
                  if (title !== null && title.trim() !== item.title) {
                    runAction(() => renameMaterialAction(item.id, title));
                  }
                }}
              >
                Umbenennen
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                aria-label={`„${item.title}“ löschen`}
                onClick={() => {
                  if (
                    window.confirm(
                      `„${item.title}“ wirklich löschen? Die Datei wird auch im Speicher gelöscht.`,
                    )
                  ) {
                    runAction(() => deleteMaterialAction(item.id));
                  }
                }}
              >
                Löschen
              </Button>
            </span>
          )}
        />
      )}
      {actionError && (
        <p aria-live="polite" className="text-sm text-danger">
          {actionError}
        </p>
      )}
    </div>
  );
}
