"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import { changePassword, deleteAccount } from "@/server/services/account";
import { signOut } from "@/server/services/auth";
import type { FormState } from "@/shared/form-state";

// Dünne Hüllen um account.ts. Passwörter werden nie zurückgegeben.

export async function changePasswordAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await changePassword(
      await getPageUser(),
      {
        currentPassword: formData.get("currentPassword"),
        newPassword: formData.get("newPassword"),
        newPasswordConfirm: formData.get("newPasswordConfirm"),
      },
      await headers(),
    );
  } catch (error) {
    return toFormState(error);
  }
  return {
    success: "Passwort geändert. Alle anderen Geräte wurden abgemeldet.",
  };
}

export async function deleteAccountAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const requestHeaders = await headers();
  try {
    await deleteAccount(
      await getPageUser(),
      { password: formData.get("password") },
      requestHeaders,
    );
  } catch (error) {
    return toFormState(error);
  }
  // Die Sitzung ist mit dem Konto gelöscht – hier nur noch das Cookie entfernen.
  await signOut(requestHeaders).catch(() => undefined);
  // `redirect()` wirft intern und muss deshalb AUSSERHALB von try/catch stehen.
  redirect("/konto-geloescht");
}
