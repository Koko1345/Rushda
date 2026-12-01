"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/button";
import { FormField, TextAreaField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { Markdown } from "@/components/markdown/markdown";
import { type FormState, initialFormState } from "@/shared/form-state";

type LessonFormProps = {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  defaults?: {
    title: string;
    slug: string;
    summary: string;
    goal: string;
    content: string;
  };
  submitLabel: string;
};

const markdownHelp =
  "Markdown: # Überschrift · **fett** · *kursiv* · - Liste · 1. Nummerierung · | Tabelle |. Arabischer Text wird automatisch erkannt.";

/** Lektion bearbeiten: Titel, Slug und Markdown-Inhalt mit Vorschau. */
export function LessonForm({ action, defaults, submitLabel }: LessonFormProps) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const [content, setContent] = useState(
    state.values?.content ?? defaults?.content ?? "",
  );
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const value = (name: "title" | "slug" | "summary" | "goal") =>
    state.values?.[name] ?? defaults?.[name] ?? "";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage message={state.message} success={state.success} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Titel"
          name="title"
          required
          defaultValue={value("title")}
          errors={state.fieldErrors?.title}
        />
        <FormField
          label="Slug (Teil der Adresse)"
          name="slug"
          hint="Leer lassen = aus dem Titel erzeugen."
          defaultValue={value("slug")}
          errors={state.fieldErrors?.slug}
        />
      </div>
      <FormField
        label="Kurzbeschreibung"
        name="summary"
        maxLength={200}
        hint="Ein Satz, was man in der Lektion macht – steht klein unter dem Titel auf der Level-Seite."
        defaultValue={value("summary")}
        errors={state.fieldErrors?.summary}
      />
      <FormField
        label="Lernziel"
        name="goal"
        maxLength={200}
        hint="Ein Satz, was man nach der Lektion können soll (z. B. „Ich kann alle 28 Buchstaben benennen.“) – steht über „Lektion abgeschlossen“."
        defaultValue={value("goal")}
        errors={state.fieldErrors?.goal}
      />

      <div className="flex flex-col gap-2">
        {/* Reiter nach dem ARIA-Muster "Tabs": https://www.w3.org/WAI/ARIA/apg/patterns/tabs/ */}
        <div role="tablist" aria-label="Ansicht" className="flex gap-1">
          {(
            [
              ["edit", "Bearbeiten"],
              ["preview", "Vorschau"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`lesson-tab-${key}`}
              aria-selected={tab === key}
              aria-controls={`lesson-panel-${key}`}
              onClick={() => setTab(key)}
              className={`rounded-xl px-3 py-1.5 text-sm font-medium ${
                tab === key
                  ? "bg-surface-muted"
                  : "text-ink-muted hover:bg-surface-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {/* Das Textfeld bleibt immer im Formular (nur versteckt), damit der Inhalt mitgeschickt wird. */}
        <div
          role="tabpanel"
          id="lesson-panel-edit"
          aria-labelledby="lesson-tab-edit"
          hidden={tab !== "edit"}
        >
          <TextAreaField
            label="Inhalt"
            name="content"
            rows={18}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            hint={markdownHelp}
            errors={state.fieldErrors?.content}
            className="font-mono text-sm"
          />
        </div>
        {tab === "preview" && (
          <div
            role="tabpanel"
            id="lesson-panel-preview"
            aria-labelledby="lesson-tab-preview"
            className="min-h-40 rounded-xl border border-line p-4"
          >
            {content.trim() ? (
              <Markdown>{content}</Markdown>
            ) : (
              <p className="text-ink-subtle">Noch kein Inhalt.</p>
            )}
          </div>
        )}
      </div>

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Wird gespeichert …" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
