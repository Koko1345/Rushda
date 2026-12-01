"use client";

import { useId, useState } from "react";
import { Button } from "@/components/button";
import { ArabicText } from "@/components/mixed-text";
import { pronunciationKey } from "@/shared/harakat";
import {
  duplicateTexts,
  type FileMatch,
  matchFile,
  runLimited,
} from "@/shared/pronunciation-matching";
import {
  checkPronunciationFile,
  formatBytes,
  pronunciationAccept,
} from "@/shared/upload-config";
import {
  type Status,
  StatusLine,
  uploadPronunciation,
} from "./pronunciation-upload";

// Mehrere Aufnahmen auf einmal: Dateien wählen → die Seite ordnet sie über den
// Dateinamen zu (pronunciation-matching.ts) → prüfen, korrigieren → hochladen.
// Jede Datei geht einzeln durch den normalen Upload-Weg (Ticket → presigned
// URL → Prüfung der ersten Bytes auf dem Server). Höchstens 3 gleichzeitig.

/** Höchstzahl Dateien pro Durchgang. */
const maxFiles = 100;
/** So viele Uploads laufen gleichzeitig. */
const parallelUploads = 3;

export type BulkTarget = {
  text: string;
  transliterations: string[];
  usedIn: string[];
  recorded: boolean;
};

type Row = {
  key: number;
  file: File;
  match: FileMatch;
  /** Gewählter Text (normalisiert) – oder null, solange keiner gewählt ist. */
  text: string | null;
  /** Fehler der Datei selbst (Typ/Größe) – solche Zeilen werden übersprungen. */
  fileError: string | null;
  status: Status;
};

let nextKey = 1;

export function BulkPronunciationUpload({
  targets,
}: {
  targets: BulkTarget[];
}) {
  const id = useId();
  const [rows, setRows] = useState<Row[]>([]);
  const [notice, setNotice] = useState("");
  const [running, setRunning] = useState(false);

  const byText = new Map(targets.map((target) => [target.text, target]));
  // Fehlende zuerst – die braucht man fast immer.
  const options = [...targets].sort(
    (a, b) => Number(a.recorded) - Number(b.recorded),
  );
  const duplicates = duplicateTexts(
    rows.filter((row) => !row.fileError).map((row) => row.text),
  );
  const ready = rows.filter(
    (row) =>
      row.text &&
      !row.fileError &&
      !duplicates.has(row.text) &&
      row.status.kind !== "done",
  );

  function choose(files: FileList | null) {
    if (!files || files.length === 0) return;
    const picked = [...files];
    setNotice(
      picked.length > maxFiles
        ? `Es wurden ${picked.length} Dateien gewählt – übernommen werden die ersten ${maxFiles}.`
        : "",
    );
    setRows(
      picked.slice(0, maxFiles).map((file) => {
        const match = matchFile(file.name, targets);
        const check = checkPronunciationFile({
          mimeType: file.type,
          size: file.size,
        });
        return {
          key: nextKey++,
          file,
          match,
          text: match.kind === "matched" ? match.text : null,
          fileError: check.ok ? null : check.message,
          status: { kind: "idle" },
        };
      }),
    );
  }

  const update = (key: number, change: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );

  async function uploadAll() {
    setRunning(true);
    setNotice("");
    const results = await runLimited(
      ready.map(
        (row) => () =>
          uploadPronunciation(row.text!, row.file, (status) =>
            update(row.key, { status }),
          ),
      ),
      parallelUploads,
    );
    const saved = results.filter(Boolean).length;
    const failed = results.length - saved;
    setNotice(
      `${saved} ${saved === 1 ? "Aufnahme" : "Aufnahmen"} gespeichert` +
        (failed > 0 ? `, ${failed} mit Fehler (siehe Liste).` : "."),
    );
    setRunning(false);
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong p-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-files`} className="text-sm font-medium">
          Dateien (bis zu {maxFiles})
        </label>
        <input
          id={`${id}-files`}
          type="file"
          multiple
          accept={pronunciationAccept}
          disabled={running}
          onChange={(event) => {
            choose(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
          className="text-sm file:me-3 file:rounded-xl file:border-0 file:bg-surface-muted file:px-3 file:py-2"
        />
        <p className="text-xs text-ink-subtle">
          Benenne jede Datei nach der <strong>Umschrift</strong> (z. B.{" "}
          <code>kataba.mp3</code>; lange Vokale doppelt, wenn es sonst
          verwechselbar ist: <code>qaala.mp3</code> = qāla, emphatische Laute
          mit Punkt: <code>ṣabara.mp3</code>) oder nach dem arabischen Text. Die
          Zuordnung kannst du unten prüfen und ändern – Mehrdeutiges wählst du
          selbst.
        </p>
      </div>

      {rows.length > 0 && (
        <ul
          aria-label="Gewählte Aufnahmen"
          className="flex flex-col divide-y divide-line rounded-xl border border-line"
        >
          {rows.map((row) => {
            const target = row.text ? byText.get(row.text) : undefined;
            const duplicate = row.text !== null && duplicates.has(row.text);
            return (
              <li
                key={row.key}
                aria-label={row.file.name}
                className="flex flex-col gap-2 px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-mono text-sm break-all">
                    {row.file.name}
                  </span>
                  <span className="text-xs text-ink-subtle">
                    {formatBytes(row.file.size)}
                  </span>
                  <span className="flex-1" />
                  {row.text && <ArabicText size="lg">{row.text}</ArabicText>}
                  <button
                    type="button"
                    disabled={running}
                    aria-label={`${row.file.name} entfernen`}
                    onClick={() =>
                      setRows((current) =>
                        current.filter((r) => r.key !== row.key),
                      )
                    }
                    className="h-9 w-9 rounded-lg border border-line-strong text-ink-subtle hover:bg-danger-soft hover:text-danger"
                  >
                    ×
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <label className="flex items-center gap-2">
                    <span className="text-xs text-ink-muted">Text</span>
                    <select
                      value={row.text ?? ""}
                      disabled={running || row.status.kind === "done"}
                      aria-label={`Text für ${row.file.name}`}
                      onChange={(event) =>
                        update(row.key, {
                          text: event.target.value || null,
                          status: { kind: "idle" },
                        })
                      }
                      className="max-w-72 rounded-lg border border-line-strong bg-surface px-2 py-1"
                    >
                      <option value="">– bitte wählen –</option>
                      {row.text && !byText.has(row.text) && (
                        <option value={row.text}>{row.text}</option>
                      )}
                      {options.map((option) => (
                        <option key={option.text} value={option.text}>
                          {option.text}
                          {option.transliterations.length > 0 &&
                            ` – ${option.transliterations.join(", ")}`}
                          {option.recorded && " (vorhanden)"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="text-xs text-ink-muted">
                      oder eintippen
                    </span>
                    <input
                      lang="ar"
                      dir="rtl"
                      autoComplete="off"
                      disabled={running || row.status.kind === "done"}
                      aria-label={`Arabischer Text für ${row.file.name}`}
                      onBlur={(event) => {
                        const typed = pronunciationKey(event.target.value);
                        if (typed) {
                          update(row.key, {
                            text: typed,
                            status: { kind: "idle" },
                          });
                          event.target.value = "";
                        }
                      }}
                      className="arabic w-32 rounded-lg border border-line-strong bg-surface px-2 py-0"
                    />
                  </label>
                </div>
                <RowHint row={row} target={target} duplicate={duplicate} />
              </li>
            );
          })}
        </ul>
      )}

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={running || ready.length === 0}
            onClick={uploadAll}
          >
            {running
              ? "Wird hochgeladen …"
              : `Alle hochladen (${ready.length})`}
          </Button>
          <button
            type="button"
            disabled={running}
            onClick={() => {
              setRows([]);
              setNotice("");
            }}
            className="text-sm underline"
          >
            Liste leeren
          </button>
        </div>
      )}
      <p role="status" className="min-h-5 text-sm text-ink">
        {notice}
      </p>
    </div>
  );
}

/** Was mit dieser Zeile los ist – immer als Text, nicht nur als Farbe. */
function RowHint({
  row,
  target,
  duplicate,
}: {
  row: Row;
  target: BulkTarget | undefined;
  duplicate: boolean;
}) {
  if (row.status.kind !== "idle") {
    return <StatusLine status={row.status} />;
  }
  if (row.fileError) {
    return <p className="text-sm text-danger">{row.fileError}</p>;
  }
  if (!row.text) {
    return (
      <p className="text-sm text-danger">
        {row.match.kind === "ambiguous"
          ? `Mehrdeutig (${row.match.candidates.join(" · ")}) – bitte wählen.`
          : "Kein passender Text gefunden – bitte wählen."}
      </p>
    );
  }
  if (duplicate) {
    return (
      <p className="text-sm text-danger">
        Diesem Text ist mehr als eine Datei zugeordnet – bitte eine entfernen.
      </p>
    );
  }
  return (
    <p className="text-sm text-ink-subtle">
      {target?.recorded
        ? "Ersetzt die vorhandene Aufnahme. "
        : target
          ? ""
          : "Neuer Text (kommt in keiner Übung vor). "}
      {target && target.usedIn.length > 0 && target.usedIn.join(" · ")}
    </p>
  );
}
