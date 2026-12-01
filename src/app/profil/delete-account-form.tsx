"use client";

import { useActionState, useState } from "react";
import { deleteAccountAction } from "@/app/actions/account";
import { Button } from "@/components/button";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { initialFormState } from "@/shared/form-state";

/**
 * Konto löschen (DSGVO Art. 17). Zwei Sicherungen gegen Versehen: erst
 * aufklappen, dann mit dem Passwort bestätigen. Geprüft wird auf dem Server.
 */
export function DeleteAccountForm({ postCount }: { postCount: number }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    deleteAccountAction,
    initialFormState,
  );

  if (!open) {
    return (
      <Button
        type="button"
        variant="danger"
        className="self-start"
        onClick={() => setOpen(true)}
      >
        Konto löschen …
      </Button>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <div className="rounded-xl bg-danger-soft p-4 text-sm text-danger">
        <p className="font-medium">Das lässt sich nicht rückgängig machen.</p>
        <p className="mt-1">
          Gelöscht werden dein Konto, dein Lernfortschritt, deine
          Quiz-Ergebnisse, Notizen, Kommentare und Benachrichtigungen.
        </p>
        {postCount > 0 && (
          <p className="mt-1 font-medium">
            {postCount === 1
              ? "Auch dein Beitrag im Lern-Feed wird gelöscht"
              : `Auch deine ${postCount} Beiträge im Lern-Feed werden gelöscht`}{" "}
            – mit allen Kommentaren darunter.
          </p>
        )}
      </div>
      <FormMessage message={state.message} />
      <FormField
        label="Zur Bestätigung: dein Passwort"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        errors={state.fieldErrors?.password}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Wird gelöscht …" : "Konto endgültig löschen"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Abbrechen
        </Button>
      </div>
    </form>
  );
}
