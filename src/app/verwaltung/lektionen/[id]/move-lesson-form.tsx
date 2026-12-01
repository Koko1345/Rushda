"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { SelectField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { type FormState, initialFormState } from "@/shared/form-state";
import type { LessonMoveTarget } from "@/server/services/lessons";

/**
 * „Level wechseln“: verschiebt die Lektion in ein anderes Level desselben
 * Bereichs (ans Ende). Rechte prüft der Service.
 */
export function MoveLessonForm({
  action,
  targets,
}: {
  action: (previous: FormState, formData: FormData) => Promise<FormState>;
  targets: LessonMoveTarget[];
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const current = targets.find((target) => target.current);
  const others = targets.filter((target) => !target.current);

  return (
    <div className="flex flex-col gap-3">
      <FormMessage message={state.message} success={state.success} />
      {current && (
        <p className="text-sm text-ink-muted">
          Jetzt in: Level {current.level} · {current.title}
        </p>
      )}
      {others.length === 0 ? (
        <p className="text-sm text-ink-muted">
          In diesem Bereich gibt es kein anderes Level, das du bearbeiten
          darfst.
        </p>
      ) : (
        <form action={formAction} className="flex flex-wrap items-end gap-3">
          <SelectField
            label="Neues Level"
            name="courseId"
            options={others.map((target) => ({
              value: target.id,
              label: `Level ${target.level} · ${target.title}`,
            }))}
            defaultValue={state.values?.courseId}
            errors={state.fieldErrors?.courseId}
          />
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? "Wird verschoben …" : "Verschieben"}
          </Button>
        </form>
      )}
      <p className="text-xs text-ink-subtle">
        Dateien, Übungen, Quiz, Karteikarten und der Lernfortschritt wandern
        mit. Die Adresse der Lektion ändert sich; sie steht danach am Ende des
        neuen Levels.
      </p>
    </div>
  );
}
