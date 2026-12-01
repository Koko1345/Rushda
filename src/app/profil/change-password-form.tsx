"use client";

import { useActionState } from "react";
import { changePasswordAction } from "@/app/actions/account";
import { Button } from "@/components/button";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { initialFormState } from "@/shared/form-state";
import { passwordMinLength } from "@/shared/schemas/auth";

/** Profil → Sicherheit: Passwort ändern (andere Geräte werden abgemeldet). */
export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(
    changePasswordAction,
    initialFormState,
  );
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormMessage message={state.message} success={state.success} />
      <FormField
        label="Aktuelles Passwort"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        required
        errors={state.fieldErrors?.currentPassword}
      />
      <FormField
        label={`Neues Passwort (mind. ${passwordMinLength} Zeichen)`}
        name="newPassword"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.newPassword}
      />
      <FormField
        label="Neues Passwort wiederholen"
        name="newPasswordConfirm"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.newPasswordConfirm}
      />
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Wird gespeichert …" : "Passwort ändern"}
      </Button>
    </form>
  );
}
