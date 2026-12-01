"use client";

import { useId, useState, useTransition } from "react";
import { reportAction } from "@/app/actions/community";
import { Button } from "@/components/button";
import { reportReasonLabels, reportReasons } from "@/shared/schemas/community";

/** "Melden" – klappt ein kleines Formular mit Grund und Details auf. */
export function ReportButton({
  kind,
  id,
  label = "Melden",
}: {
  kind: "post" | "comment";
  id: string;
  label?: string;
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (done) {
    return (
      <p role="status" className="text-sm text-ink-muted">
        {done}
      </p>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-ink-subtle hover:text-danger"
      >
        {label}
      </button>
    );
  }
  return (
    <form
      className="flex w-full flex-col gap-3 rounded-xl border border-line bg-surface-muted p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await reportAction(
            kind,
            id,
            String(data.get("reason") ?? ""),
            String(data.get("details") ?? ""),
          );
          if (result.message) setError(result.message);
          else setDone(result.success);
        });
      }}
    >
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm font-medium text-ink">
          Warum meldest du das?
        </legend>
        {reportReasons.map((reason) => (
          <label key={reason} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="reason"
              value={reason}
              required
              className="h-4 w-4 accent-[var(--brand-fill)]"
            />
            {reportReasonLabels[reason]}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-sm" htmlFor={`${formId}-d`}>
        Details (optional)
      </label>
      <textarea
        id={`${formId}-d`}
        name="details"
        rows={2}
        maxLength={1000}
        className="field"
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" size="sm" disabled={pending}>
          Meldung senden
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
        >
          Abbrechen
        </Button>
      </div>
    </form>
  );
}
