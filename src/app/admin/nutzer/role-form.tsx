"use client";

import { useActionState } from "react";
import { setUserRoleAction } from "@/app/actions/users";
import { Button } from "@/components/button";
import { initialFormState } from "@/shared/form-state";
import type { UserRole } from "@/shared/schemas/user";

type RoleFormProps = {
  userId: string;
  currentRole: UserRole;
};

/** Knopf zum Umschalten zwischen STUDENT und TEACHER. */
export function RoleForm({ userId, currentRole }: RoleFormProps) {
  const [state, formAction, pending] = useActionState(
    setUserRoleAction,
    initialFormState,
  );
  const nextRole = currentRole === "TEACHER" ? "STUDENT" : "TEACHER";
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (
          nextRole === "STUDENT" &&
          !window.confirm(
            "Lehrerrolle entziehen? Dabei werden auch alle Level-Zuweisungen dieses Lehrers entfernt.",
          )
        ) {
          event.preventDefault();
        }
      }}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="role" value={nextRole} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {nextRole === "TEACHER" ? "Zum Lehrer machen" : "Lehrerrolle entziehen"}
      </Button>
      {state.message && (
        <p aria-live="polite" className="text-sm text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
