"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/server/auth/permissions";
import { toFormState } from "@/server/forms";
import { setUserRole } from "@/server/services/users";
import type { FormState } from "@/shared/form-state";

export async function setUserRoleAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    // Die Rechte prüft der Service – nicht die Seite, nicht der Button.
    const actor = await getCurrentUser(await headers());
    await setUserRole(actor, {
      userId: formData.get("userId"),
      role: formData.get("role"),
    });
  } catch (error) {
    return toFormState(error);
  }
  // Seite mit den neuen Daten neu laden.
  refresh();
  return {};
}
