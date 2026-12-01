"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { FormField } from "@/components/form-field";
import { type FormState, initialFormState } from "@/shared/form-state";

/** Moderation (nur Admin): Beitrag ausblenden – mit Grund – oder wieder zeigen. */
export function HideForm({
  hidden,
  action,
}: {
  hidden: boolean;
  action: (hidden: boolean, reason?: string) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(
    (_previous: FormState, formData: FormData) =>
      action(!hidden, String(formData.get("reason") ?? "")),
    initialFormState,
  );
  return (
    <form action={formAction} className="flex flex-col gap-3">
      {!hidden && (
        <FormField
          label="Grund (sieht der Verfasser)"
          name="reason"
          maxLength={300}
        />
      )}
      <Button
        type="submit"
        variant={hidden ? "secondary" : "danger"}
        disabled={pending}
        className="self-start"
      >
        {hidden ? "Wieder einblenden" : "Ausblenden"}
      </Button>
      {state.message && (
        <p aria-live="polite" className="text-sm text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
