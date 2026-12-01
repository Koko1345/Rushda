"use client";

import { useEffect, useRef, useState } from "react";
import { playAudio, stopAudio } from "./player";

// Lautsprecher-Knopf für eine Aussprache-Aufnahme. Ohne Aufnahme (`src` fehlt)
// bleibt er sichtbar, aber deaktiviert – so sieht man, dass hier etwas fehlt.

export type AudioState = "idle" | "loading" | "playing" | "error";

const sizes = {
  sm: "h-9 w-9",
  md: "h-11 w-11", // 44 px: empfohlene Mindestgröße für Fingertipp
  lg: "h-14 w-14",
} as const;

/**
 * Abspielen/Stoppen einer Aufnahme mit Zustand – geteilt von `AudioButton` und
 * Kacheln, die selbst als Abspielknopf dienen (Buchstaben-Übersicht).
 */
export function useAudioToggle(src: string | undefined) {
  const [state, setState] = useState<AudioState>("idle");
  // Für Tests und Statistik: wie oft vollständig abgespielt.
  const [plays, setPlays] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function toggle() {
    if (!src) {
      return;
    }
    if (state === "playing" || state === "loading") {
      stopAudio();
      return;
    }
    setState("loading");
    try {
      const result = await playAudio(src, () => {
        if (mounted.current) setState("playing");
      });
      if (!mounted.current) return;
      setState("idle");
      if (result === "ended") setPlays((count) => count + 1);
    } catch {
      if (mounted.current) setState("error");
    }
  }

  return { state, plays, toggle };
}

export function AudioButton({
  src,
  label,
  size = "md",
  className = "",
}: {
  src: string | undefined;
  /** Wofür der Knopf ist, z. B. „Aussprache von بَ“ – für Screenreader. */
  label: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const { state, plays, toggle } = useAudioToggle(src);

  const missing = !src;
  const busy = state === "playing" || state === "loading";
  const title = missing
    ? "Noch keine Aufnahme"
    : state === "error"
      ? "Die Aufnahme konnte nicht abgespielt werden"
      : undefined;

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={missing}
      aria-label={missing ? `${label} (noch keine Aufnahme)` : label}
      aria-pressed={busy}
      title={title}
      data-state={missing ? "missing" : state}
      data-plays={plays}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 ${
        busy
          ? "border-brand bg-brand-fill text-on-brand-fill"
          : state === "error"
            ? "border-danger/40 text-danger"
            : "border-line-strong bg-surface text-brand hover:border-brand hover:bg-brand-soft"
      } ${sizes[size]} ${className}`}
    >
      <SpeakerIcon muted={missing || state === "error"} />
    </button>
  );
}

export function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-1/2 w-1/2"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" />
      {muted ? (
        <path d="m22 9-6 6m0-6 6 6" />
      ) : (
        <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
      )}
    </svg>
  );
}
