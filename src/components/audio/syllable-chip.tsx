"use client";

import { SpeakerIcon, useAudioToggle } from "./audio-button";

/**
 * Kleines Kärtchen „بَ ba“ zum Antippen – spielt die Aufnahme ab.
 * Ohne Aufnahme: sichtbar, aber deaktiviert.
 */
export function SyllableChip({
  text,
  transliteration,
  src,
}: {
  text: string;
  transliteration: string;
  src: string | undefined;
}) {
  const { state, plays, toggle } = useAudioToggle(src);
  const missing = !src;
  const busy = state === "playing" || state === "loading";
  const label = `${transliteration} anhören`;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={missing}
      aria-label={missing ? `${label} (noch keine Aufnahme)` : label}
      aria-pressed={busy}
      title={missing ? "Noch keine Aufnahme" : undefined}
      data-plays={plays}
      className={`relative flex min-w-14 flex-col items-center rounded-xl border px-2 pt-0.5 pb-1.5 transition enabled:cursor-pointer enabled:hover:border-brand enabled:hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-60 ${
        busy ? "border-brand bg-brand-soft" : "border-line bg-surface"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute end-0.5 top-0.5 flex h-4 w-4 items-center justify-center ${busy ? "text-brand" : "text-ink-subtle"}`}
      >
        <SpeakerIcon muted={missing} />
      </span>
      <span
        lang="ar"
        dir="rtl"
        className="arabic text-2xl leading-[1.7] text-ink"
      >
        {text}
      </span>
      <span className="text-xs leading-none text-ink-muted italic">
        {transliteration}
      </span>
    </button>
  );
}
