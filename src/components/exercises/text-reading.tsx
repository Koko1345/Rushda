"use client";

import { useState } from "react";
import { AudioButton } from "@/components/audio/audio-button";
import { playAudio, stopAudio } from "@/components/audio/player";
import { lineText } from "@/shared/exercise-logic";
import { pronunciationKey } from "@/shared/harakat";
import type { TextReadingData } from "@/shared/schemas/exercises";
import type { AudioMap } from "@/shared/schemas/pronunciations";

const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
/** 12 → „١٢“ (arabisch-indische Ziffern wie im Mushaf) */
const toArabicDigits = (value: number) =>
  String(value).replace(/\d/g, (digit) => arabicDigits[Number(digit)]!);

/**
 * Sätze und Verse lesen: Jedes Wort lässt sich antippen und anhören, die
 * ganze Zeile ebenso. Umschrift und Übersetzung sind zuerst verborgen – erst
 * selbst lesen, dann nachsehen.
 */
export function TextReadingPlayer({
  data,
  audio,
}: {
  data: TextReadingData;
  audio: AudioMap;
}) {
  const [showTransliteration, setShowTransliteration] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [selected, setSelected] = useState<{ line: number; word: number }>();
  const soundOf = (text: string) => audio[pronunciationKey(text)];

  function choose(line: number, word: number, text: string) {
    setSelected({ line, word });
    const src = soundOf(text);
    if (src) playAudio(src).catch(() => {});
    else stopAudio();
  }

  const toggleClass = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition ${
      active
        ? "bg-brand-fill text-on-brand-fill"
        : "border border-line-strong text-ink-muted hover:bg-surface-muted"
    }`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {data.reference ? (
          <p className="text-sm font-medium text-ink-muted">{data.reference}</p>
        ) : (
          <p className="text-sm text-ink-muted">
            Tippe ein Wort an, um es zu hören.
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={showTransliteration}
            onClick={() => setShowTransliteration(!showTransliteration)}
            className={toggleClass(showTransliteration)}
          >
            Umschrift
          </button>
          <button
            type="button"
            aria-pressed={showTranslation}
            onClick={() => setShowTranslation(!showTranslation)}
            className={toggleClass(showTranslation)}
          >
            Übersetzung
          </button>
        </div>
      </div>

      <ol className="flex flex-col gap-3">
        {data.lines.map((line, lineIndex) => {
          const whole = lineText(line);
          const label = line.verse
            ? `Vers ${line.verse} anhören`
            : `Zeile ${lineIndex + 1} anhören`;
          const chosen =
            selected?.line === lineIndex
              ? line.words[selected.word]
              : undefined;
          return (
            <li
              key={lineIndex}
              aria-label={
                line.verse ? `Vers ${line.verse}` : `Zeile ${lineIndex + 1}`
              }
              className="flex flex-col gap-2 rounded-2xl bg-surface-muted p-4"
            >
              <div className="flex items-start gap-3">
                <p
                  lang="ar"
                  dir="rtl"
                  className={`arabic flex-1 text-3xl leading-[2.3] ${data.quran ? "quran" : ""}`}
                >
                  {line.words.map((word, wordIndex) => (
                    <span key={wordIndex}>
                      <button
                        type="button"
                        title={word.transliteration}
                        onClick={() => choose(lineIndex, wordIndex, word.text)}
                        data-active={chosen === word ? "true" : undefined}
                        className={`rounded-lg px-0.5 transition hover:bg-brand-soft ${
                          chosen === word
                            ? "bg-brand-soft text-brand-strong"
                            : ""
                        }`}
                      >
                        {word.text}
                      </button>{" "}
                    </span>
                  ))}
                  {line.verse !== null && (
                    <span aria-hidden="true" className="text-accent">
                      ﴿{toArabicDigits(line.verse)}﴾
                    </span>
                  )}
                </p>
                <AudioButton src={soundOf(whole)} label={label} size="sm" />
              </div>
              <p aria-live="polite" className="min-h-5 text-sm">
                {chosen && (
                  <>
                    <strong>{chosen.transliteration}</strong>
                    {chosen.meaning && <> – „{chosen.meaning}“</>}
                    {!soundOf(chosen.text) && (
                      <span className="text-ink-subtle">
                        {" "}
                        (noch keine Aufnahme)
                      </span>
                    )}
                  </>
                )}
              </p>
              {showTransliteration && (
                <p className="text-ink-muted italic">
                  {line.words.map((word) => word.transliteration).join(" ")}
                </p>
              )}
              {showTranslation && line.translation && (
                <p className="text-ink">„{line.translation}“</p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
