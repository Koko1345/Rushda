"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { TextAreaField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { type FormState, initialFormState } from "@/shared/form-state";

/** Kurzbeschreibung des eigenen Kanals. */
export function BioForm({
  action,
  defaultBio,
}: {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  defaultBio: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <FormMessage message={state.message} success={state.success} />
      <TextAreaField
        label="Über mich"
        name="bio"
        rows={3}
        maxLength={600}
        defaultValue={state.values?.bio ?? defaultBio}
        hint="Erscheint auf deinem Kanal – z. B. was du unterrichtest."
        errors={state.fieldErrors?.bio}
      />
      <Button
        type="submit"
        variant="secondary"
        disabled={pending}
        className="self-start"
      >
        Speichern
      </Button>
    </form>
  );
}
