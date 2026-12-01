"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { FormField, SelectField, TextAreaField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { type FormState, initialFormState } from "@/shared/form-state";

type CourseFormProps = {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  sections: { id: string; title: string }[];
  defaults: {
    sectionId: string;
    title?: string;
    slug?: string;
    description?: string;
  };
  submitLabel: string;
};

export function CourseForm({
  action,
  sections,
  defaults,
  submitLabel,
}: CourseFormProps) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const value = (name: keyof CourseFormProps["defaults"]) =>
    state.values?.[name] ?? defaults[name] ?? "";
  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      <FormMessage message={state.message} success={state.success} />
      <SelectField
        label="Bereich"
        name="sectionId"
        options={sections.map((s) => ({ value: s.id, label: s.title }))}
        defaultValue={value("sectionId")}
        errors={state.fieldErrors?.sectionId}
      />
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
        hint="Nur a–z, Ziffern und Bindestriche. Leer lassen = aus dem Titel erzeugen."
        defaultValue={value("slug")}
        errors={state.fieldErrors?.slug}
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
