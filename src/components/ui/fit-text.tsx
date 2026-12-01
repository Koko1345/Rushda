"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";

/** Größte Schriftgröße der Deko-Titel (px). */
const MAX_SIZE = 112;
/** Messgröße (px) – daraus wird die passende Größe hochgerechnet. */
const PROBE_SIZE = 100;

/**
 * Gemeinsame Größe für Deko-Schriftzüge in mehreren Karten: Alle Elemente mit
 * `data-fit-text` bekommen DIESELBE Schriftgröße (CSS-Variable `--fit-size`) –
 * so groß, dass auch der längste ganz in seine Karte passt, höchstens MAX_SIZE.
 * Gleiche Größe + gleiche Zeilenhöhe + unten ausgerichtet = gleiche Grundlinie
 * in allen Karten. Misst neu bei Größenänderung und nach dem Laden der Schrift.
 */
export function FitTextGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) {
      return;
    }
    const measure = () => {
      const items = [...root.querySelectorAll<HTMLElement>("[data-fit-text]")];
      if (items.length === 0) {
        return;
      }
      root.style.setProperty("--fit-size", `${PROBE_SIZE}px`);
      let ratio = Infinity;
      for (const item of items) {
        const box = item.parentElement;
        if (!box || item.scrollWidth === 0) {
          continue;
        }
        const style = getComputedStyle(box);
        const available =
          box.clientWidth -
          parseFloat(style.paddingInlineStart) -
          parseFloat(style.paddingInlineEnd);
        ratio = Math.min(ratio, available / item.scrollWidth);
      }
      const size = Number.isFinite(ratio)
        ? Math.min(MAX_SIZE, Math.floor(PROBE_SIZE * ratio))
        : MAX_SIZE;
      root.style.setProperty("--fit-size", `${size}px`);
    };
    measure();
    void document.fonts?.ready.then(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
