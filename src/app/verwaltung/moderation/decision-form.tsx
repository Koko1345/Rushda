"use client";

import { useId, useState, useTransition } from "react";
import { decideReportAction } from "@/app/actions/community";
import { Button } from "@/components/button";

/** Ausblenden (mit Begründung für den Verfasser) oder Meldung abweisen. */
export function DecisionForm({
  kind,
  id,
}: {
  kind: "post" | "comment";
  id: string;
}) {
  const reasonId = useId();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const decide = (action: "hide" | "dismiss") =>
    startTransition(async () => {
      setError(undefined);
      const result = await decideReportAction(kind, id, action, reason);
      if (result.message) setError(result.message);
    });

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <label htmlFor={reasonId} className="text-sm font-medium text-ink">
        Grund (sieht der Verfasser)
      </label>
      <input
        id={reasonId}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        maxLength={300}
        className="field"
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="danger"
          disabled={pending}
          onClick={() => decide("hide")}
        >
          Ausblenden
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => decide("dismiss")}
        >
          Meldung abweisen
        </Button>
      </div>
    </div>
  );
}
