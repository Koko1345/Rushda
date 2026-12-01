// Achtzackiger Stern (Rub el Hizb-Form aus zwei gedrehten Quadraten) – das
// wiederkehrende Schmuckelement der Seite. Rein dekorativ (aria-hidden).

export function StarOrnament({
  className = "h-6 w-6 text-accent-line",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
    >
      <rect x="9" y="9" width="22" height="22" />
      <rect x="9" y="9" width="22" height="22" transform="rotate(45 20 20)" />
      <circle cx="20" cy="20" r="4" />
    </svg>
  );
}

// Eine Kachel des Musters als SVG. Als CSS-Maske benutzt: Die Farbe kommt aus
// `background-color: currentColor` – so folgt das Muster den Design-Tokens
// (auch im Dunkelmodus), ohne SVG-IDs, die auf einer Seite doppelt wären.
const patternTile = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" fill="none" stroke="black" stroke-width="1"><rect x="18" y="18" width="20" height="20"/><rect x="18" y="18" width="20" height="20" transform="rotate(45 28 28)"/><path d="M0 0l10 10M56 0 46 10M0 56l10-10M56 56 46 46"/></svg>`,
);

/**
 * Feines, gekacheltes Sternmuster als Hintergrund (z. B. für den Kopfbereich
 * der Startseite). Liegt hinter dem Inhalt und ist sehr zurückhaltend.
 */
export function StarPattern({ className = "" }: { className?: string }) {
  const mask = `url("data:image/svg+xml,${patternTile}")`;
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 bg-current text-accent-line opacity-(--pattern-opacity) ${className}`}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    />
  );
}

/** Trennlinie mit Stern in der Mitte. */
export function OrnamentDivider() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-3 text-accent-line"
    >
      <span className="h-px flex-1 bg-line" />
      <StarOrnament className="h-4 w-4" />
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
