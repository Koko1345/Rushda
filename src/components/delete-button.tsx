"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { type FormState, initialFormState } from "@/shared/form-state";

type DeleteButtonProps = {
  /** Server Action (meist mit `.bind` an eine ID gebunden). */
  action: (previous: FormState) => Promise<FormState>;
  label: string;
  confirmText: string;
};

/** Löschen-Knopf mit Sicherheitsabfrage und Fehlermeldung (z. B. "noch nicht leer"). */
export function DeleteButton({
  action,
  label,
  confirmText,
}: DeleteButtonProps) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(confirmText)) {
          event.preventDefault();
        }
      }}
      className="flex flex-col items-start gap-2"
    >
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? "Wird gelöscht …" : label}
      </Button>
      {state.message && (
        <p aria-live="polite" className="text-sm text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
