"use client";

import { useActionState } from "react";
import { setDailyGoalAction } from "@/app/actions/flashcards";
import { Button } from "@/components/button";
import { FormMessage } from "@/components/form-message";
import { dailyGoalOptions } from "@/shared/flashcards";
import { initialFormState } from "@/shared/form-state";

const optionLabels: Record<(typeof dailyGoalOptions)[number], string> = {
  5: "Locker – 5 Lernschritte",
  10: "Normal – 10 Lernschritte",
  20: "Viel – 20 Lernschritte",
};

/** Profil: eigenes Tagesziel wählen. */
export function GoalForm({ current }: { current: number }) {
  const [state, formAction, pending] = useActionState(
    setDailyGoalAction,
    initialFormState,
  );
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <FormMessage message={state.message} success={state.success} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-ink">
          Wie viel möchtest du pro Tag lernen?
        </legend>
        {dailyGoalOptions.map((value) => (
          <label key={value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="dailyGoal"
              value={value}
              defaultChecked={value === current}
              className="h-4 w-4 accent-[var(--brand-fill)]"
            />
            {optionLabels[value]}
          </label>
        ))}
      </fieldset>
      <Button type="submit" disabled={pending} className="self-start">
        Tagesziel speichern
      </Button>
    </form>
  );
}
