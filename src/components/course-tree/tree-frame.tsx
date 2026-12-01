"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";

/**
 * Rahmen des Inhaltsbaums. Großer Bildschirm: Spalte rechts, die beim Scrollen
 * stehen bleibt (eigener Scrollbereich). Handy: zugeklappt hinter „Inhalt“.
 */
export function TreeFrame({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // Lange Kurse: die aktuelle Lektion in den sichtbaren Teil der Spalte holen.
  // Nur die Spalte scrollt, nicht die Seite (deshalb kein scrollIntoView).
  useEffect(() => {
    const box = scroller.current;
    const current = box?.querySelector<HTMLElement>("[data-current]");
    if (!box || !current) return;
    const top =
      current.getBoundingClientRect().top - box.getBoundingClientRect().top;
    // Nur, wenn sie sonst unten abgeschnitten wäre.
    if (top + current.offsetHeight > box.clientHeight) {
      box.scrollTop = top - box.clientHeight / 3;
    }
  }, []);

  return (
    <nav
      aria-label="Kursinhalt"
      className="lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="kursinhalt"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-medium text-ink lg:hidden"
      >
        <span className="flex items-center gap-2">
          <Icon name="layers" className="h-4 w-4 text-brand" />
          Inhalt
        </span>
        <Icon
          name="chevronRight"
          className={`h-4 w-4 text-ink-subtle transition ${open ? "rotate-90" : "rtl:rotate-180"}`}
        />
      </button>
      <div
        id="kursinhalt"
        ref={scroller}
        className={`${open ? "block" : "hidden"} mt-2 rounded-2xl border border-line bg-surface p-3 lg:mt-0 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:border-0 lg:bg-transparent lg:p-0`}
      >
        {children}
      </div>
    </nav>
  );
}
