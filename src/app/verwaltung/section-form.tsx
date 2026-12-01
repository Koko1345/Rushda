"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { FormField, SelectField, TextAreaField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { type FormState, initialFormState } from "@/shared/form-state";

type SectionFormProps = {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  defaults?: {
    title: string;
    titleAr: string | null;
    slug: string;
    description: string;
    parentId: string | null;
  };
  /** Mögliche übergeordnete Bereiche (nur oberste, ohne den Bereich selbst). */
  parents: { id: string; title: string }[];
  submitLabel: string;
};

export function SectionForm({
  action,
  defaults,
  parents,
  submitLabel,
}: SectionFormProps) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  // Nach einem Fehler die eingegebenen Werte zeigen, sonst die gespeicherten.
  const value = (name: keyof NonNullable<SectionFormProps["defaults"]>) =>
    state.values?.[name] ?? defaults?.[name] ?? "";
  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      <FormMessage message={state.message} success={state.success} />
      <FormField
        label="Titel"
        name="title"
        required
        defaultValue={value("title")}
        errors={state.fieldErrors?.title}
      />
      <FormField
        label="Arabischer Titel (optional)"
        name="titleAr"
        lang="ar"
        dir="rtl"
        defaultValue={value("titleAr")}
        errors={state.fieldErrors?.titleAr}
      />
      <FormField
        label="Slug (Teil der Adresse)"
        name="slug"
        hint="Nur a–z, Ziffern und Bindestriche. Leer lassen = aus dem Titel erzeugen."
        defaultValue={value("slug")}
        errors={state.fieldErrors?.slug}
      />
      <SelectField
        label="Gehört zu (optional)"
        name="parentId"
        hint="Als Unterbereich erscheint er nicht auf der Startseite, sondern auf der Seite des gewählten Bereichs (z. B. Arabisch → Lesen)."
        options={[
          { value: "", label: "– oberster Bereich (Startseite) –" },
          ...parents.map((parent) => ({
            value: parent.id,
            label: parent.title,
          })),
        ]}
        defaultValue={value("parentId")}
        errors={state.fieldErrors?.parentId}
      />
      <TextAreaField
        label="Beschreibung"
        name="description"
        rows={3}
        defaultValue={value("description")}
        errors={state.fieldErrors?.description}
      />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Wird gespeichert …" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
