import type { ReactNode } from "react";
import { StarOrnament } from "@/components/ui/ornament";

/** Gemeinsamer Rahmen für Anmelden und Registrieren. */
export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 py-4">
      <div className="card flex flex-col gap-6 p-6 sm:p-8">
        <header className="flex flex-col items-center gap-2 text-center">
          <StarOrnament className="h-9 w-9 text-accent-line" />
          <h1 className="font-display text-3xl font-medium text-ink">
            {title}
          </h1>
          <p className="text-ink-muted">{subtitle}</p>
        </header>
        {children}
      </div>
      <p className="text-center text-sm text-ink-muted">{footer}</p>
    </div>
  );
}
