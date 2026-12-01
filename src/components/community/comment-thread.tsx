"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition } from "react";
import {
  completeCommentMediaUploadAction,
  createCommentAction,
  deleteCommentAction,
  requestCommentMediaUploadAction,
  setTeacherAnswerAction,
  updateCommentAction,
} from "@/app/actions/community";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Avatar } from "@/components/feed/post-parts";
import { MixedText } from "@/components/mixed-text";
import {
  statusText,
  type UploadStatus,
  uploadWithTicket,
} from "@/components/upload/upload-with-ticket";
import type { CommentThread, ViewerComment } from "@/shared/schemas/community";
import { checkPostMediaFile, postMediaAccept } from "@/shared/upload-config";
import { ReportButton } from "./report-button";

const timeFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Berlin",
});

/** Fragen und Kommentare unter einem Beitrag. */
export function CommentThreadView({
  postId,
  thread,
}: {
  postId: string;
  thread: CommentThread;
}) {
  const topLevel = thread.comments.filter((c) => c.parentId === null);
  const repliesOf = (id: string) =>
    thread.comments.filter((c) => c.parentId === id);

  return (
    <div className="flex flex-col gap-5">
      {thread.canComment && (
        <CommentForm
          postId={postId}
          parentId={null}
          canAttachMedia={thread.canAttachMedia}
          label="Deine Frage oder dein Kommentar"
          submitLabel="Senden"
        />
      )}
      {topLevel.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Noch keine Fragen. Trau dich – Fragen helfen auch anderen.
        </p>
      ) : (
        <ol aria-label="Fragen und Kommentare" className="flex flex-col gap-4">
          {topLevel.map((comment) => (
            <li key={comment.id} className="flex flex-col gap-3">
              <CommentItem
                comment={comment}
                postId={postId}
                canReply={thread.canComment}
                canAttachMedia={thread.canAttachMedia}
              />
              {repliesOf(comment.id).length > 0 && (
                <ol
                  aria-label="Antworten"
                  className="ms-5 flex flex-col gap-3 border-s-2 border-line ps-4 sm:ms-8"
                >
                  {repliesOf(comment.id).map((reply) => (
                    <li key={reply.id}>
                      <CommentItem
                        comment={reply}
                        postId={postId}
                        canReply={false}
                        canAttachMedia={thread.canAttachMedia}
                      />
                    </li>
                  ))}
                </ol>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function CommentItem({
  comment,
  postId,
  canReply,
  canAttachMedia,
}: {
  comment: ViewerComment;
  postId: string;
  canReply: boolean;
  canAttachMedia: boolean;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "reply">("view");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const run = (task: () => Promise<{ message?: string }>) =>
    startTransition(async () => {
      setError(undefined);
      const result = await task();
      if (result.message) setError(result.message);
    });

  return (
    <article
      id={`kommentar-${comment.id}`}
      aria-label={`Kommentar von ${comment.author.name}`}
      className={`flex scroll-mt-24 flex-col gap-2 rounded-2xl border p-4 ${
        comment.isTeacherAnswer
          ? "border-brand/40 bg-brand-soft/60"
          : "border-line bg-surface"
      }`}
    >
      <header className="flex flex-wrap items-center gap-2">
        <Avatar name={comment.author.name} />
        <span className="flex flex-col">
          {comment.author.channelSlug ? (
            <Link
              href={`/lehrer/${comment.author.channelSlug}`}
              className="font-medium text-ink hover:text-brand"
            >
              {comment.author.name}
            </Link>
          ) : (
            <span className="font-medium text-ink">{comment.author.name}</span>
          )}
          <span className="text-xs text-ink-subtle">
            {timeFormat.format(new Date(comment.createdAt))}
            {comment.edited && " · bearbeitet"}
          </span>
        </span>
        <span className="ms-auto flex flex-wrap gap-1.5">
          {comment.author.isTeacher && <Badge tone="preview">Lehrer</Badge>}
          {comment.isTeacherAnswer && (
            <Badge tone="success">Antwort des Lehrers</Badge>
          )}
          {comment.hidden && <Badge tone="draft">Ausgeblendet</Badge>}
        </span>
      </header>

      {mode === "edit" ? (
        <EditForm
          initial={comment.body}
          pending={pending}
          onCancel={() => setMode("view")}
          onSave={(body) =>
            run(async () => {
              const result = await updateCommentAction(comment.id, body);
              if (!result.message) setMode("view");
              return result;
            })
          }
        />
      ) : (
        <p className="whitespace-pre-line text-ink">
          <MixedText text={comment.body} />
        </p>
      )}

      {comment.media && <CommentMedia media={comment.media} />}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {canReply && mode !== "reply" && (
          <button
            type="button"
            onClick={() => setMode("reply")}
            className="font-medium text-brand hover:underline"
          >
            Antworten
          </button>
        )}
        {comment.canEdit && mode === "view" && (
          <button
            type="button"
            onClick={() => setMode("edit")}
            className="text-ink-muted hover:text-ink"
          >
            Bearbeiten
          </button>
        )}
        {comment.canMarkAnswer && (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              run(() =>
                setTeacherAnswerAction(comment.id, !comment.isTeacherAnswer),
              )
            }
            className="text-ink-muted hover:text-ink"
          >
            {comment.isTeacherAnswer
              ? "Markierung entfernen"
              : "Als Antwort des Lehrers markieren"}
          </button>
        )}
        {comment.canDelete && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (window.confirm("Diesen Kommentar wirklich löschen?")) {
                run(() => deleteCommentAction(comment.id));
              }
            }}
            className="text-ink-muted hover:text-danger"
          >
            Löschen
          </button>
        )}
        {comment.canReport && <ReportButton kind="comment" id={comment.id} />}
      </div>
      {error && (
        <p aria-live="polite" className="text-sm text-danger">
          {error}
        </p>
      )}

      {mode === "reply" && (
        <CommentForm
          postId={postId}
          parentId={comment.id}
          canAttachMedia={canAttachMedia}
          label={`Antwort an ${comment.author.name}`}
          submitLabel="Antworten"
          onDone={() => setMode("view")}
          onCancel={() => setMode("view")}
        />
      )}
    </article>
  );
}

function CommentMedia({
  media,
}: {
  media: NonNullable<ViewerComment["media"]>;
}) {
  if (media.mimeType.startsWith("video/")) {
    return (
      <video
        controls
        playsInline
        preload="metadata"
        src={media.url}
        className="aspect-video w-full max-w-xl rounded-xl bg-ink"
      />
    );
  }
  if (media.mimeType.startsWith("image/")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={media.url}
        alt="Bild zur Antwort"
        loading="lazy"
        className="max-h-96 rounded-xl object-contain"
      />
    );
  }
  return (
    <audio controls preload="metadata" src={media.url} className="w-full" />
  );
}

function EditForm({
  initial,
  pending,
  onSave,
  onCancel,
}: {
  initial: string;
  pending: boolean;
  onSave: (body: string) => void;
  onCancel: () => void;
}) {
  const [body, setBody] = useState(initial);
  return (
    <div className="flex flex-col gap-2">
      <textarea
        aria-label="Kommentar bearbeiten"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={3}
        maxLength={2000}
        className="field"
      />
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={pending}
          onClick={() => onSave(body)}
        >
          Speichern
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Abbrechen
        </Button>
      </div>
      <p className="text-xs text-ink-subtle">
        Bearbeiten geht nur in den ersten 5 Minuten nach dem Schreiben.
      </p>
    </div>
  );
}

/** Neue Frage/Antwort – für Lehrer des Beitrags optional mit Video/Bild/Audio. */
function CommentForm({
  postId,
  parentId,
  canAttachMedia,
  label,
  submitLabel,
  onDone,
  onCancel,
}: {
  postId: string;
  parentId: string | null;
  canAttachMedia: boolean;
  label: string;
  submitLabel: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string>();
  const [upload, setUpload] = useState<UploadStatus>({ kind: "idle" });
  const [pending, startTransition] = useTransition();
  const busy = pending || upload.kind === "busy";

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const body = String(data.get("body") ?? "");
        const file = data.get("file");
        setError(undefined);
        startTransition(async () => {
          const created = await createCommentAction(postId, body, parentId);
          if (!created.ok) {
            setError(created.message);
            return;
          }
          if (file instanceof File && file.size > 0) {
            // Erst der Kommentar, dann das Medium (derselbe sichere Upload-Weg).
            const ok = await uploadWithTicket(
              file,
              checkPostMediaFile,
              (f) => requestCommentMediaUploadAction(created.id, f),
              completeCommentMediaUploadAction,
              setUpload,
            );
            if (!ok) return; // Kommentar ist da, Fehler zum Medium steht unten.
          }
          formRef.current?.reset();
          setUpload({ kind: "idle" });
          onDone?.();
        });
      }}
    >
      <label htmlFor={`${id}-body`} className="text-sm font-medium text-ink">
        {label}
      </label>
      <textarea
        id={`${id}-body`}
        name="body"
        required
        rows={3}
        maxLength={2000}
        dir="auto"
        className="field"
      />
      {canAttachMedia && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-file`} className="text-sm text-ink-muted">
            Video, Bild oder Audio anhängen (optional)
          </label>
          <input
            id={`${id}-file`}
            name="file"
            type="file"
            accept={postMediaAccept}
            className="text-sm file:me-3 file:rounded-lg file:border-0 file:bg-surface-muted file:px-3 file:py-1.5"
          />
        </div>
      )}
      {upload.kind !== "idle" && (
        <p
          aria-live="polite"
          className={`text-sm ${upload.kind === "error" ? "text-danger" : "text-ink-muted"}`}
        >
          {statusText(upload)}
        </p>
      )}
      {error && (
        <p aria-live="polite" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Wird gesendet …" : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Abbrechen
          </Button>
        )}
      </div>
    </form>
  );
}
