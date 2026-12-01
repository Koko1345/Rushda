"use client";

import Link from "next/link";
import { SpeakerIcon, useAudioToggle } from "@/components/audio/audio-button";
import { ArabicText } from "@/components/mixed-text";
import { Icon } from "@/components/ui/icon";
import { heavyLetterLabel } from "@/shared/arabic-letters";
import type { AlphabetLetter } from "@/shared/schemas/alphabet";

/**
 * Eine Kachel der Buchstaben-Übersicht: Antippen spielt den Namen ab, der
 * Info-Knopf unten führt zur Buchstabenseite.
 */
export function LetterTile({
  letter,
  src,
}: {
  letter: Pick<AlphabetLetter, "id" | "char" | "name" | "heavy">;
  src: string | undefined;
}) {
  const { state, plays, toggle } = useAudioToggle(src);
  const missing = !src;
  const busy = state === "playing" || state === "loading";
  const label = `Name von ${letter.name} anhören`;

  return (
    <li
      dir="ltr"
      data-state={missing ? "missing" : state}
      className={`group relative flex flex-col items-center gap-1 rounded-2xl border bg-surface p-3 shadow-soft transition duration-200 focus-within:border-brand hover:-translate-y-0.5 hover:shadow-lift ${
        busy
          ? "border-brand bg-brand-soft"
          : "border-line hover:border-brand/50"
      }`}
    >
      {/* Der Knopf deckt die ganze Kachel ab (after:inset-0) – nur der
          Info-Knopf liegt darüber (relative z-10). */}
      <button
        type="button"
        onClick={toggle}
        disabled={missing}
        aria-label={missing ? `${label} (noch keine Aufnahme)` : label}
        aria-pressed={busy}
        title={missing ? "Noch keine Aufnahme" : undefined}
        data-plays={plays}
        className="flex flex-col items-center rounded-xl after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand enabled:cursor-pointer disabled:cursor-not-allowed"
      >
        <span
          className={`absolute end-2.5 top-2.5 h-4 w-4 ${
            busy
              ? "text-brand"
              : state === "error"
                ? "text-danger"
                : "text-ink-subtle group-hover:text-brand"
          }`}
        >
          <SpeakerIcon muted={missing || state === "error"} />
        </span>
        <ArabicText size="xl" className={letter.heavy ? "text-mark" : ""}>
          {letter.char}
        </ArabicText>
        <span className="text-sm font-medium text-ink-muted group-hover:text-ink">
          {letter.name}
        </span>
        {/* Nicht nur Farbe: das Wort steht auch da. Die Zeile ist bei allen
            Kacheln da (sonst leer) – so sitzt der Info-Knopf überall gleich hoch. */}
        <span className="min-h-4 text-xs leading-4 font-medium text-mark">
          {letter.heavy ? heavyLetterLabel : ""}
        </span>
      </button>
      <Link
        href={`/buchstaben/${letter.id}`}
        aria-label={`Infos zu ${letter.name}`}
        title={`Infos zu ${letter.name}`}
        className="relative z-10 mt-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface text-brand transition-colors hover:border-brand hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
      >
        <Icon name="info" className="h-6 w-6" />
      </Link>
    </li>
  );
}
