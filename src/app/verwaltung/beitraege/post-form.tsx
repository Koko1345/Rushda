"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/button";
import { FormField, TextAreaField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Markdown } from "@/components/markdown/markdown";
import type { PostTargets } from "@/server/services/posts";
import { type FormState, initialFormState } from "@/shared/form-state";

/** Beitrag schreiben: Bereich, optional Lektion, Titel und Text (Markdown). */
export function PostForm({
  action,
  targets,
  defaults,
  submitLabel,
}: {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  targets: PostTargets;
  defaults?: {
    sectionId: string;
    lessonId: string | null;
    title: string;
    body: string;
  };
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const value = (name: "sectionId" | "lessonId" | "title" | "body") =>
    state.values?.[name] ?? defaults?.[name] ?? "";
  const [sectionId, setSectionId] = useState(
    value("sectionId") || targets[0]?.id || "",
  );
  const [body, setBody] = useState(value("body"));
  const [preview, setPreview] = useState(false);
  const lessons = targets.find((t) => t.id === sectionId)?.lessons ?? [];

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <FormMessage message={state.message} success={state.success} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="field-sectionId" className="text-sm font-medium">
            Bereich
          </label>
          <select
            id="field-sectionId"
            name="sectionId"
            value={sectionId}
            onChange={(event) => setSectionId(event.target.value)}
            className="field"
          >
            {targets.map((target) => (
              <option key={target.id} value={target.id}>
                {target.title}
              </option>
            ))}
          </select>
          {state.fieldErrors?.sectionId && (
            <p className="text-sm text-danger">
              {state.fieldErrors.sectionId.join(" ")}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="field-lessonId" className="text-sm font-medium">
            Passt zu Lektion (optional)
          </label>
          <select
            // Neuer Schlüssel je Bereich: Auswahl zurücksetzen.
            key={sectionId}
            id="field-lessonId"
            name="lessonId"
            defaultValue={value("lessonId")}
            className="field"
          >
            <option value="">– keine –</option>
            {lessons.map((lesson) => (
              <option key={lesson.id} value={lesson.id}>
                {lesson.course}: {lesson.title}
              </option>
            ))}
          </select>
          {state.fieldErrors?.lessonId && (
            <p className="text-sm text-danger">
              {state.fieldErrors.lessonId.join(" ")}
            </p>
          )}
        </div>
      </div>

      <FormField
        label="Titel"
        name="title"
        required
        maxLength={140}
        defaultValue={value("title")}
        errors={state.fieldErrors?.title}
      />

      <div className="flex flex-col gap-2">
        <div className="flex gap-1 text-sm">
          <button
            type="button"
            onClick={() => setPreview(false)}
            aria-pressed={!preview}
            className={`rounded-lg px-3 py-1.5 ${!preview ? "bg-surface-muted font-medium text-ink" : "text-ink-muted"}`}
          >
            Schreiben
          </button>
          <button
            type="button"
            onClick={() => setPreview(true)}
            aria-pressed={preview}
            className={`rounded-lg px-3 py-1.5 ${preview ? "bg-surface-muted font-medium text-ink" : "text-ink-muted"}`}
          >
            Vorschau
          </button>
        </div>
        {preview ? (
          <div className="paper min-h-40">
            {body.trim() ? (
              <Markdown>{body}</Markdown>
            ) : (
              <p className="text-ink-subtle">Noch kein Text.</p>
            )}
          </div>
        ) : (
          <TextAreaField
            label="Text"
            name="body"
            rows={10}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            hint="Markdown: **fett**, *kursiv*, - Liste, # Überschrift. Arabisch wird automatisch erkannt. Video, Bild oder Audio lädst du nach dem Speichern hoch."
            errors={state.fieldErrors?.body}
          />
        )}
        {/* In der Vorschau steht das Textfeld nicht im Formular – Wert mitschicken. */}
        {preview && <input type="hidden" name="body" value={body} />}
      </div>

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Wird gespeichert …" : submitLabel}
      </Button>
    </form>
  );
}
