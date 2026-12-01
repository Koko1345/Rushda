"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  completePronunciationUploadAction,
  requestPronunciationUploadAction,
} from "@/app/actions/pronunciations";
import { Button } from "@/components/button";
import { putWithProgress } from "@/components/upload/put-with-progress";
import {
  checkPronunciationFile,
  formatBytes,
  pronunciationAccept,
  pronunciationRule,
} from "@/shared/upload-config";

export type Status =
  | { kind: "idle" }
  | { kind: "busy"; text: string; progress?: number }
  | { kind: "done"; text: string }
  | { kind: "error"; text: string };

/** Ereignis: Eine Aufnahme aus der Liste „Fehlt noch“ wurde gespeichert. */
export const savedEvent = "dar-al-ilm:pronunciation-saved";

/**
 * Meldung auf Seitenebene. Nach dem Speichern baut der Server die Liste neu
 * auf – der Eintrag (samt seiner eigenen Statuszeile) verschwindet aus
 * „Fehlt noch“. Diese Meldung steht außerhalb der Liste und bleibt sichtbar.
 */
export function SavedAnnouncer() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    const show = (event: Event) =>
      setMessage((event as CustomEvent<string>).detail);
    window.addEventListener(savedEvent, show);
    return () => window.removeEventListener(savedEvent, show);
  }, []);
  return (
    <p role="status" className="min-h-5 text-sm text-brand">
      {message}
    </p>
  );
}

/** Ablauf wie bei Lektionsdateien: anfordern → hochladen → prüfen lassen. */
export async function uploadPronunciation(
  text: string,
  file: File,
  onStatus: (status: Status) => void,
): Promise<boolean> {
  // Vorab im Browser prüfen (bequem) – verbindlich prüft der Server.
  const check = checkPronunciationFile({
    mimeType: file.type,
    size: file.size,
  });
  if (!check.ok) {
    onStatus({ kind: "error", text: check.message });
    return false;
  }
  try {
    onStatus({ kind: "busy", text: "wird vorbereitet" });
    const request = await requestPronunciationUploadAction(text, {
      mimeType: file.type,
      size: file.size,
    });
    if (!request.ok) {
      onStatus({ kind: "error", text: request.message });
      return false;
    }
    await putWithProgress(request.uploadUrl, file, request.contentType, (p) =>
      onStatus({ kind: "busy", text: "lädt hoch", progress: p }),
    );
    onStatus({ kind: "busy", text: "wird geprüft" });
    const result = await completePronunciationUploadAction(request.ticket);
    if (result.message) {
      onStatus({ kind: "error", text: result.message });
      return false;
    }
    onStatus({ kind: "done", text: result.success ?? "Gespeichert." });
    return true;
  } catch (error) {
    onStatus({
      kind: "error",
      text: error instanceof Error ? error.message : "Unbekannter Fehler.",
    });
    return false;
  }
}

export function StatusLine({ status }: { status: Status }) {
  return (
    <p
      aria-live="polite"
      className={`min-h-5 text-sm ${
        status.kind === "error"
          ? "text-danger"
          : status.kind === "done"
            ? "text-brand"
            : "text-ink-subtle"
      }`}
    >
      {status.kind === "idle"
        ? ""
        : status.kind === "busy" && status.progress !== undefined
          ? `${status.text} – ${status.progress} %`
          : status.text}
    </p>
  );
}

/** Freies Formular: arabischen Text eingeben, Datei wählen, hochladen. */
export function PronunciationUploadForm() {
  const id = useId();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  const busy = status.kind === "busy";

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const text = String(data.get("text") ?? "");
        const file = data.get("file");
        if (!(file instanceof File) || file.size === 0) {
          setStatus({ kind: "error", text: "Bitte wähle eine Audiodatei." });
          return;
        }
        if (await uploadPronunciation(text, file, setStatus)) {
          formRef.current?.reset();
        }
      }}
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-text`} className="text-sm font-medium">
          Arabischer Text
        </label>
        <input
          id={`${id}-text`}
          name="text"
          lang="ar"
          dir="rtl"
          required
          maxLength={100}
          autoComplete="off"
          placeholder="بَ"
          className="arabic rounded-xl border border-line-strong bg-surface px-3 py-1 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
        <p className="text-xs text-ink-subtle">
          Genau so, wie er in Übungen steht – mit Harakat. Gibt es schon eine
          Aufnahme für den Text, wird sie ersetzt.
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-file`} className="text-sm font-medium">
          Aufnahme
        </label>
        <input
          id={`${id}-file`}
          name="file"
          type="file"
          required
          accept={pronunciationAccept}
          className="text-sm file:me-3 file:rounded-xl file:border-0 file:bg-surface-muted file:px-3 file:py-2"
        />
        <p className="text-xs text-ink-subtle">
          MP3, M4A, OGG oder WAV bis {formatBytes(pronunciationRule.maxBytes)}.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          Hochladen
        </Button>
        <StatusLine status={status} />
      </div>
    </form>
  );
}

/**
 * Kompakter Knopf für einen festen Text (Liste „Fehlt noch“ oder „Ersetzen“):
 * Datei wählen → wird sofort hochgeladen.
 */
export function PronunciationFileButton({
  text,
  label,
}: {
  text: string;
  label: string;
}) {
  const id = useId();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const busy = status.kind === "busy";
  return (
    <span className="flex flex-col items-end gap-1">
      {/* Das echte Dateifeld ist unsichtbar; die Beschriftung sieht aus wie ein Knopf. */}
      <label
        htmlFor={id}
        className={`cursor-pointer rounded-xl border border-line-strong px-3 py-1.5 text-sm font-medium hover:bg-surface-muted has-focus-visible:ring-2 has-focus-visible:ring-brand ${busy ? "pointer-events-none opacity-60" : ""}`}
      >
        {label}
        <input
          id={id}
          type="file"
          accept={pronunciationAccept}
          disabled={busy}
          aria-label={`${label}: ${text}`}
          className="sr-only"
          onChange={async (event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            if (file) {
              if (await uploadPronunciation(text, file, setStatus)) {
                window.dispatchEvent(
                  new CustomEvent(savedEvent, {
                    detail: `Aufnahme gespeichert: ${text}`,
                  }),
                );
              }
              input.value = "";
            }
          }}
        />
      </label>
      {status.kind !== "idle" && <StatusLine status={status} />}
    </span>
  );
}
