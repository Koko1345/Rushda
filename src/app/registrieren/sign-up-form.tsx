"use client";

import { useActionState } from "react";
import { signUpAction } from "@/app/actions/auth";
import { Button } from "@/components/button";
import { FormField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { initialFormState } from "@/shared/form-state";
import { passwordMinLength } from "@/shared/schemas/auth";

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(
    signUpAction,
    initialFormState,
  );
  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <FormMessage message={state.message} />
      <FormField
        label="Name"
        name="name"
        autoComplete="name"
        required
        defaultValue={state.values?.name}
        errors={state.fieldErrors?.name}
      />
      <FormField
        label="E-Mail"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        errors={state.fieldErrors?.email}
      />
      <FormField
        label={`Passwort (mind. ${passwordMinLength} Zeichen)`}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.password}
      />
      <FormField
        label="Passwort wiederholen"
        name="passwordConfirm"
        type="password"
        autoComplete="new-password"
        required
        errors={state.fieldErrors?.passwordConfirm}
      />
      <Button type="submit" disabled={pending}>
        {pending ? "Wird registriert …" : "Registrieren"}
      </Button>
    </form>
  );
}
