"use client";

import { useActionState } from "react";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { type FormState, initialFormState } from "@/shared/form-state";

type StatusToggleProps = {
  active: boolean;
  /** Server Action, gebunden an die ID: (neuerWert) => … */
  action: (value: boolean) => Promise<FormState>;
  activeBadge: { label: string; tone: "preview" | "draft" | "neutral" };
  inactiveBadge: { label: string; tone: "preview" | "draft" | "neutral" };
  activateLabel: string;
  deactivateLabel: string;
};

/** Zeigt einen Status als Abzeichen und schaltet ihn per Knopf um. */
export function StatusToggle({
  active,
  action,
  activeBadge,
  inactiveBadge,
  activateLabel,
  deactivateLabel,
}: StatusToggleProps) {
  const [state, formAction, pending] = useActionState(
    () => action(!active),
    initialFormState,
  );
  const badge = active ? activeBadge : inactiveBadge;
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-3">
      <Badge tone={badge.tone}>{badge.label}</Badge>
      <Button type="submit" variant="secondary" disabled={pending}>
        {active ? deactivateLabel : activateLabel}
      </Button>
      {state.message && (
        <p aria-live="polite" className="text-sm text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** Veröffentlicht ↔ Entwurf. */
export function PublishToggle({
  published,
  action,
}: {
  published: boolean;
  action: (value: boolean) => Promise<FormState>;
}) {
  return (
    <StatusToggle
      active={published}
      action={action}
      activeBadge={{ label: "Veröffentlicht", tone: "preview" }}
      inactiveBadge={{ label: "Entwurf", tone: "draft" }}
      activateLabel="Veröffentlichen"
      deactivateLabel="Veröffentlichung zurücknehmen"
    />
  );
}
