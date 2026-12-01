"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { SelectField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { type FormState, initialFormState } from "@/shared/form-state";

type Teacher = { id: string; name: string; email: string };

export function AssignTeacherForm({
  available,
  action,
}: {
  available: Teacher[];
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  if (available.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        Keine weiteren Lehrer verfügbar. Ernenne Nutzer unter „Nutzer“ zum
        Lehrer.
      </p>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1">
          <SelectField
            label="Lehrer hinzufügen"
            name="userId"
            options={available.map((t) => ({
              value: t.id,
              label: `${t.name} (${t.email})`,
            }))}
            errors={state.fieldErrors?.userId}
          />
        </div>
        <Button type="submit" disabled={pending}>
          Zuweisen
        </Button>
      </div>
      <FormMessage message={state.message} success={state.success} />
    </form>
  );
}

export function RemoveTeacherButton({
  name,
  action,
}: {
  name: string;
  action: () => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  return (
    <form action={formAction} className="flex items-center gap-2">
      <Button
        type="submit"
        variant="secondary"
        disabled={pending}
        aria-label={`${name} entfernen`}
      >
        Entfernen
      </Button>
      {state.message && (
        <span className="text-sm text-danger">{state.message}</span>
      )}
    </form>
  );
}
