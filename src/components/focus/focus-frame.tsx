"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Icon } from "@/components/ui/icon";

// Fokus-Modus für Quiz und Übungen: Solange jemand ein Quiz macht, bleibt die
// Seite, wie sie ist (Kopfzeile, Pfad, Inhaltsbaum) – aber in der Lektion steht
// nur noch dieses Quiz. Lektionstext, Tabellen, Karten und die anderen Übungen
// sind ausgeblendet (kein Nachschauen nebenbei).
//
// Technik: Das laufende Quiz trägt `data-focus-active`, <html> bekommt
// `data-quiz-focus`. Eine CSS-Regel in globals.css blendet dann im <article>
// alles aus, was das Quiz weder enthält noch darin liegt (per `:has()`).
// Ausnahme: Elemente mit der Klasse `focus-keep` (Pfad, Kartentitel).
// `display: none` nimmt das Ausgeblendete auch aus Tab-Reihenfolge und
// Screenreader. Der Spielstand bleibt, weil nichts neu aufgebaut wird.
//
// Der Spieler darin meldet über `useFocusMode(aktiv, beenden)`, wann er läuft.

type FocusControl = {
  setActive: (active: boolean) => void;
  setExit: (exit: () => void) => void;
};

const FocusContext = createContext<FocusControl | null>(null);

/**
 * Für Spieler: `active` = gerade läuft ein Quiz (→ Fokus-Modus), `onExit` =
 * was „Zurück zur Lektion“ (oder Esc) tun soll, z. B. zurück zum Start.
 * Außerhalb eines `FocusFrame` tut der Hook nichts.
 */
export function useFocusMode(active: boolean, onExit: () => void) {
  const control = useContext(FocusContext);
  useEffect(() => {
    if (!control) return;
    control.setExit(onExit);
  });
  useEffect(() => {
    control?.setActive(active);
  }, [control, active]);
}

export function FocusFrame({
  label = "Quiz",
  children,
}: {
  /** „Quiz“ oder „Übung“ – für den Hinweis über dem laufenden Quiz. */
  label?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const exitRef = useRef<(() => void) | null>(null);
  const control = useMemo<FocusControl>(
    () => ({
      setActive,
      setExit: (onExit) => {
        exitRef.current = onExit;
      },
    }),
    [],
  );

  const exit = useCallback(() => {
    exitRef.current?.();
    setActive(false);
  }, []);

  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.dataset.quizFocus = "";
    // Die Karte nach oben holen – darüber ist ja jetzt (fast) nichts mehr.
    const frame = ref.current;
    const card = frame?.closest("section") ?? frame;
    card?.scrollIntoView({ block: "start" });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") exit();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      delete root.dataset.quizFocus;
      window.removeEventListener("keydown", onKey);
      // Zurück in der Lektion: wieder zur Karte (sonst stünde man irgendwo).
      requestAnimationFrame(() => {
        if (card?.isConnected) card.scrollIntoView({ block: "center" });
      });
    };
  }, [active, exit]);

  return (
    <FocusContext.Provider value={control}>
      <div
        ref={ref}
        data-focus-active={active ? "" : undefined}
        className="flex flex-col gap-4"
      >
        {active && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-muted px-3 py-2 text-sm text-ink-muted">
            <span>
              {label === "Quiz" ? "Während des Quiz" : "Während der Übung"} ist
              der Lektionstext ausgeblendet.
            </span>
            <button
              type="button"
              onClick={exit}
              className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3 py-1 font-medium text-ink transition hover:bg-surface"
            >
              <Icon name="close" className="h-4 w-4" />
              Zurück zur Lektion
            </button>
          </div>
        )}
        <div className="flex flex-col">{children}</div>
      </div>
    </FocusContext.Provider>
  );
}
