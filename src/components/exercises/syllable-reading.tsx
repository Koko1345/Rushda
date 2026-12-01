"use client";

import { useState } from "react";
import { AudioButton } from "@/components/audio/audio-button";
import { playAudio, stopAudio } from "@/components/audio/player";
import { Button } from "@/components/button";
import { wordOf } from "@/shared/exercise-logic";
import { joinableParts, pronunciationKey } from "@/shared/harakat";
import type { SyllableReadingData } from "@/shared/schemas/exercises";
import type { AudioMap } from "@/shared/schemas/pronunciations";

/**
 * Ein Wort Silbe für Silbe: Jeder Schritt hebt die nächste Silbe IM
 * zusammenhängenden Wort hervor und spielt sie ab; am Ende das ganze Wort.
 */
export function SyllableReadingPlayer({
  data,
  audio,
}: {
  data: SyllableReadingData;
  audio: AudioMap;
}) {
  const [wordIndex, setWordIndex] = useState(0);
  // -1: noch nichts hervorgehoben; 0…n-1: Silbe; n: ganzes Wort.
  const [step, setStep] = useState(-1);

  const word = data.words[wordIndex]!;
  const { syllables } = word;
  const whole = wordOf(word);
  const soundOf = (text: string) => audio[pronunciationKey(text)];
  const done = step >= syllables.length;

  function goTo(nextStep: number) {
    setStep(nextStep);
    const text = nextStep < syllables.length ? syllables[nextStep]! : whole;
    const src = soundOf(text);
    if (src) {
      playAudio(src).catch(() => {});
    } else {
      stopAudio();
    }
  }

  function changeWord(index: number) {
    stopAudio();
    setWordIndex(index);
    setStep(-1);
  }

  // Silben als eigene <span>s, aber mit unsichtbaren Verbindern (ZWJ), damit die
  // Buchstaben auch an den Grenzen verbunden bleiben.
  const parts = joinableParts(syllables);
  const current =
    step >= 0 && step < syllables.length ? syllables[step] : undefined;

  return (
    <div className="flex flex-col gap-4">
      {data.words.length > 1 && (
        <p className="text-sm text-ink-muted">
          Wort {wordIndex + 1} von {data.words.length}
        </p>
      )}

      <p
        lang="ar"
        dir="rtl"
        className="arabic text-center text-6xl leading-[1.8]"
        data-step={step}
      >
        {parts.map((part, index) => (
          <span
            key={index}
            data-active={index === step || done ? "true" : undefined}
            className={
              index === step
                ? "rounded bg-brand-soft text-brand-strong"
                : done
                  ? "text-brand"
                  : step >= 0 && index > step
                    ? "text-ink-subtle"
                    : undefined
            }
          >
            {part}
          </span>
        ))}
      </p>

      <p aria-live="polite" className="min-h-6 text-center text-lg">
        {done ? (
          <>
            <strong>{word.transliteration}</strong>
            {word.meaning && <> – „{word.meaning}“</>}
          </>
        ) : current ? (
          <>
            Silbe {step + 1} von {syllables.length}
            {!soundOf(current) && (
              <span className="text-sm text-ink-subtle">
                {" "}
                (noch keine Aufnahme)
              </span>
            )}
          </>
        ) : (
          "Lies Silbe für Silbe mit."
        )}
      </p>

      <div className="flex flex-wrap justify-center gap-3">
        {!done ? (
          <Button type="button" onClick={() => goTo(step + 1)}>
            {step + 1 < syllables.length
              ? step < 0
                ? "Erste Silbe"
                : "Nächste Silbe"
              : "Ganzes Wort"}
          </Button>
        ) : (
          <>
            <AudioButton src={soundOf(whole)} label={`${whole} anhören`} />
            <Button type="button" variant="secondary" onClick={() => goTo(0)}>
              Von vorn
            </Button>
          </>
        )}
      </div>

      {/* Silben einzeln zum Antippen (Reihenfolge von rechts nach links). */}
      <ul
        dir="rtl"
        aria-label="Silben einzeln"
        className="flex flex-wrap justify-center gap-2"
      >
        {syllables.map((syllable, index) => (
          <li key={index}>
            <button
              type="button"
              lang="ar"
              onClick={() => goTo(index)}
              aria-label={`Silbe ${index + 1}: ${syllable}`}
              className={`arabic min-w-14 rounded-xl border px-3 text-3xl leading-[1.9] ${
                index === step
                  ? "border-brand bg-brand-soft"
                  : "border-line-strong"
              }`}
            >
              {syllable}
            </button>
          </li>
        ))}
      </ul>

      {data.words.length > 1 && (
        <nav aria-label="Wörter" className="flex justify-between gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={wordIndex === 0}
            onClick={() => changeWord(wordIndex - 1)}
          >
            ← Voriges Wort
          </Button>
          <Button
            type="button"
            variant={done ? "primary" : "secondary"}
            disabled={wordIndex === data.words.length - 1}
            onClick={() => changeWord(wordIndex + 1)}
          >
            Nächstes Wort →
          </Button>
        </nav>
      )}
    </div>
  );
}
