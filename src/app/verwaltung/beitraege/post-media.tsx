"use client";

import { useRef, useState, useTransition } from "react";
import {
  completePostMediaUploadAction,
  removePostMediaAction,
  requestPostMediaUploadAction,
} from "@/app/actions/posts";
import { Button } from "@/components/button";
import { putWithProgress } from "@/components/upload/put-with-progress";
import {
  checkPostMediaFile,
  formatBytes,
  postMediaAccept,
  uploadRules,
} from "@/shared/upload-config";

type Status =
  | { kind: "idle" }
  | { kind: "busy"; text: string; progress?: number }
  | { kind: "error"; text: string };

/** Medium eines Beitrags: Video, Bild oder Audio hochladen, ersetzen, entfernen. */
export function PostMediaManager({
  postId,
  media,
}: {
  postId: string;
  media: { url: string; mimeType: string; sizeBytes: number } | null;
}) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = status.kind === "busy";

  async function upload(file: File) {
    const check = checkPostMediaFile({ mimeType: file.type, size: file.size });
    if (!check.ok) {
      setStatus({ kind: "error", text: check.message });
      return;
    }
    try {
      setStatus({ kind: "busy", text: "wird vorbereitet" });
      const request = await requestPostMediaUploadAction(postId, {
        mimeType: file.type,
        size: file.size,
      });
      if (!request.ok) {
        setStatus({ kind: "error", text: request.message });
        return;
      }
      await putWithProgress(request.uploadUrl, file, request.contentType, (p) =>
        setStatus({ kind: "busy", text: "lädt hoch", progress: p }),
      );
      setStatus({ kind: "busy", text: "wird geprüft" });
      const result = await completePostMediaUploadAction(request.ticket);
      setStatus(
        result.message
          ? { kind: "error", text: result.message }
          : { kind: "idle" },
      );
    } catch (error) {
      setStatus({
        kind: "error",
        text: error instanceof Error ? error.message : "Unbekannter Fehler.",
      });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {media && (
        <div className="flex flex-col gap-2">
          {media.mimeType.startsWith("video/") ? (
            <video
              controls
              playsInline
              preload="metadata"
              src={media.url}
              className="aspect-video w-full rounded-xl bg-ink"
            />
          ) : media.mimeType.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={media.url}
              alt="Bild des Beitrags"
              className="max-h-80 rounded-xl object-contain"
            />
          ) : (
            <audio controls src={media.url} className="w-full" />
          )}
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-muted">
            {media.mimeType} · {formatBytes(media.sizeBytes)}
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() =>
                startTransition(async () => {
                  const result = await removePostMediaAction(postId);
                  if (result.message) {
                    setStatus({ kind: "error", text: result.message });
                  }
                })
              }
            >
              Medium entfernen
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-line-strong p-4">
        <label htmlFor="post-media" className="text-sm font-medium">
          {media ? "Medium ersetzen" : "Video, Bild oder Audio hinzufügen"}
        </label>
        <input
          ref={inputRef}
          id="post-media"
          type="file"
          accept={postMediaAccept}
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
          className="text-sm file:me-3 file:rounded-lg file:border-0 file:bg-brand-fill file:px-3 file:py-2 file:text-on-brand-fill"
        />
        <p className="text-xs text-ink-subtle">
          Video bis {formatBytes(uploadRules.VIDEO.maxBytes)} · Bild bis{" "}
          {formatBytes(uploadRules.IMAGE.maxBytes)} · Audio bis{" "}
          {formatBytes(uploadRules.AUDIO.maxBytes)}
        </p>
        {status.kind !== "idle" && (
          <p
            aria-live="polite"
            className={`text-sm ${status.kind === "error" ? "text-danger" : "text-ink-muted"}`}
          >
            {status.kind === "busy" && status.progress !== undefined
              ? `${status.text} – ${status.progress} %`
              : status.text}
          </p>
        )}
      </div>
    </div>
  );
}
