"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { toFormState } from "@/server/forms";
import { registerUser, signIn, signOut } from "@/server/services/auth";
import type { FormState } from "@/shared/form-state";

// Dünne Hüllen: FormData lesen → Service aufrufen → Fehler ins Formular oder weiterleiten.
// `redirect()` wirft intern und muss deshalb AUSSERHALB von try/catch stehen.

export async function signUpAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  try {
    await registerUser(
      {
        ...values,
        password: formData.get("password"),
        passwordConfirm: formData.get("passwordConfirm"),
      },
      await headers(),
    );
  } catch (error) {
    return toFormState(error, values);
  }
  redirect("/profil");
}

export async function signInAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  try {
    await signIn(
      { ...values, password: formData.get("password") },
      await headers(),
    );
  } catch (error) {
    return toFormState(error, values);
  }
  redirect("/profil");
}

export async function signOutAction() {
  await signOut(await headers());
  redirect("/");
}
