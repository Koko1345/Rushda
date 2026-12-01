"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";

/**
 * Knopf „Designs“ in der Kopfzeile: klappt die Test-Farbschemata auf (Nacht,
 * A–D, 4–7). Direkt in der Kopfzeile wären sie zu breit (allein
 * ~290 px – auf Tablets lief die Seite seitlich über). Bleibt beim Umschalten
 * offen; schließt mit Escape, Klick daneben oder erneutem Klick.
 */
export function DesignMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={ref} className="sm:relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Test-Designs"
        title="Test-Designs"
        onClick={() => setOpen(!open)}
        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-surface-muted hover:text-ink ${
          open ? "bg-surface-muted text-ink" : "text-ink-muted"
        }`}
      >
        <Icon name="palette" />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-4 top-full z-40 mt-2 rounded-2xl border border-line bg-surface p-3 shadow-lift sm:inset-x-auto sm:start-auto sm:end-0 sm:w-max"
      >
        <p className="eyebrow mb-1 px-1">Test-Designs</p>
        <div
          role="group"
          aria-label="Farbschemata"
          className="flex flex-wrap items-center gap-1"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
