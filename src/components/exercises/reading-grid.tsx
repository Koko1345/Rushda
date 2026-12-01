"use client";

import { useState } from "react";
import {
  AudioButton,
  SpeakerIcon,
  useAudioToggle,
} from "@/components/audio/audio-button";
import { playAudio, stopAudio } from "@/components/audio/player";
import { Button } from "@/components/button";
import { useFocusMode } from "@/components/focus/focus-frame";
import {
  HighlightedArabic,
  VowelLegend,
} from "@/components/highlighted-arabic";
import { readingOrder, seededRandom } from "@/shared/exercise-logic";
import { pronunciationKey } from "@/shared/harakat";
import {
  type ReadingCard,
  readingCardWords,
  type ReadingGridData,
} from "@/shared/schemas/exercises";
import type { AudioMap } from "@/shared/schemas/pronunciations";

/**
 * Lesetafel: viele Karten (Buchstaben oder Wörter) zum lauten Lesen – wie die
 * Seiten eines Lese-Hefts. Antippen spielt die Aufnahme ab (bei „Wörter
 * einzeln“ jede Silbe für sich); mit „Karten umdrehen“ zeigt Antippen erst die
 * Lösung auf der Rückseite. „Quiz“
 * zeigt eine Karte nach der anderen; das Ergebnis bleibt im Browser (es ist
 * eine Übung, keine Prüfung).
 */
export function ReadingGridPlayer({
  data,
  audio,
}: {
  data: ReadingGridData;
  audio: AudioMap;
}) {
  const { cards } = data;
  // Erste Mischung mit fester Zufallsfolge (gleich auf Server und Browser),
  // jede weitere mit echtem Zufall.
  const [order, setOrder] = useState(() =>
    readingOrder(
      cards.length,
      data.startShuffled && !data.fixedOrder,
      seededRandom(cards.map((card) => card.text).join(" ")),
    ),
  );
  const [shuffled, setShuffled] = useState(
    data.startShuffled && !data.fixedOrder,
  );
  const [showTransliteration, setShowTransliteration] = useState(false);
  const [selected, setSelected] = useState<number>();
  // „Karten umdrehen“: welche Karten gerade die Rückseite zeigen.
  const [flipped, setFlipped] = useState<ReadonlySet<number>>(new Set());
  const [check, setCheck] = useState<number[] | null>(null);
  // Jede Runde „Quiz“ beginnt frisch (auch mit denselben Karten).
  const [round, setRound] = useState(0);

  // Das Quiz (Selbst prüfen) liegt im Fokus-Modus über der Seite.
  useFocusMode(check !== null, () => {
    stopAudio();
    setCheck(null);
  });

  function startCheck(indices: number[]) {
    stopAudio();
    setRound((current) => current + 1);
    setCheck(indices);
  }

  const soundOfText = (text: string) => audio[pronunciationKey(text)];
  const wordsOf = (card: ReadingCard) =>
    readingCardWords(card, data.splitWords);

  function playText(text: string) {
    const src = soundOfText(text);
    if (src) playAudio(src).catch(() => {});
    else stopAudio();
  }

  /** Die ganze Karte – bei „Wörter einzeln“ gibt es dafür keine Aufnahme. */
  function play(card: ReadingCard) {
    if (data.splitWords) stopAudio();
    else playText(card.text);
  }

  function toggleFlip(index: number) {
    stopAudio();
    setFlipped((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function arrange(nextShuffled: boolean) {
    stopAudio();
    setSelected(undefined);
    setFlipped(new Set());
    setShuffled(nextShuffled);
    setOrder(readingOrder(cards.length, nextShuffled));
  }

  if (check) {
    return (
      <SelfCheck
        key={round}
        cards={check.map((index) => cards[index]!)}
        indices={check}
        colorVowels={data.colorVowels}
        quran={data.quran}
        wordsOf={wordsOf}
        soundOfText={soundOfText}
        play={play}
        onRepeat={startCheck}
      />
    );
  }

  const chosen = selected === undefined ? undefined : cards[selected];
  const toggleClass = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition ${
      active
        ? "bg-brand-fill text-on-brand-fill"
        : "border border-line-strong text-ink-muted hover:bg-surface-muted"
    }`;

  const short = allShort(cards);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">
          {data.flipCards
            ? "Lies jede Karte laut. Tippe sie an, um sie umzudrehen – hinten steht die Lösung."
            : data.splitWords
              ? "Lies jede Karte laut. Tippe eine Silbe an, um sie zu hören."
              : "Lies jede Karte laut. Tippe sie an, um sie zu hören."}
        </p>
        <div className="flex flex-wrap gap-2">
          {!data.fixedOrder && (
            <div role="group" aria-label="Reihenfolge" className="flex gap-2">
              <button
                type="button"
                aria-pressed={!shuffled}
                onClick={() => arrange(false)}
                className={toggleClass(!shuffled)}
              >
                Der Reihe nach
              </button>
              <button
                type="button"
                aria-pressed={shuffled}
                onClick={() => arrange(true)}
                title={shuffled ? "Neu mischen" : undefined}
                className={toggleClass(shuffled)}
              >
                Gemischt
              </button>
            </div>
          )}
          {data.flipCards ? (
            flipped.size > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setFlipped(new Set());
                }}
                className={toggleClass(false)}
              >
                Alle zurückdrehen
              </button>
            )
          ) : (
            <button
              type="button"
              aria-pressed={showTransliteration}
              onClick={() => setShowTransliteration(!showTransliteration)}
              className={toggleClass(showTransliteration)}
            >
              Umschrift
            </button>
          )}
        </div>
      </div>

      {data.colorVowels && <VowelLegend />}

      {/* RTL: Die erste Karte steht rechts oben – wie im Heft. */}
      <ol
        dir="rtl"
        aria-label="Karten"
        className={`grid grid-cols-2 gap-3 ${
          // Mehrere Silben je Karte brauchen mehr Breite (eine Zeile).
          data.splitWords ? "lg:grid-cols-3" : "sm:grid-cols-3 lg:grid-cols-4"
        }`}
      >
        {order.map((index, position) => {
          const card = cards[index]!;
          if (data.flipCards) {
            return (
              <FlipCard
                key={index}
                card={card}
                position={position}
                flipped={flipped.has(index)}
                onFlip={() => toggleFlip(index)}
                colorVowels={data.colorVowels}
                quran={data.quran}
                words={wordsOf(card)}
                soundOfText={soundOfText}
                short={short}
              />
            );
          }
          const active = index === selected;
          if (data.splitWords) {
            return (
              <li key={index} className="flex">
                <div
                  role="group"
                  aria-label={`Karte ${position + 1}: ${card.text}`}
                  data-active={active ? "true" : undefined}
                  dir="rtl"
                  className={`relative flex w-full items-stretch justify-center gap-x-1 rounded-2xl border px-1 py-2.5 sm:gap-x-2 sm:px-2 ${
                    active
                      ? "border-brand bg-brand-soft"
                      : "border-line bg-surface-muted"
                  }`}
                >
                  {/* Ein Lautsprecher je Karte: „hier kann man hören“. */}
                  <span
                    aria-hidden="true"
                    className="absolute start-1 top-1 flex h-5 w-5 items-center justify-center text-ink-subtle"
                  >
                    <SpeakerIcon muted={false} />
                  </span>
                  {wordsOf(card).map((word) => (
                    <SyllableButton
                      key={word.text}
                      text={word.text}
                      transliteration={word.transliteration}
                      src={soundOfText(word.text)}
                      showTransliteration={showTransliteration}
                      colorVowels={data.colorVowels}
                      quran={data.quran}
                      onPlay={() => setSelected(index)}
                    />
                  ))}
                </div>
              </li>
            );
          }
          return (
            <li key={index} className="flex">
              <button
                type="button"
                onClick={() => {
                  setSelected(index);
                  play(card);
                }}
                aria-label={`Karte ${position + 1}: ${card.text}`}
                data-active={active ? "true" : undefined}
                className={`flex w-full flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-3 transition hover:border-brand ${
                  active
                    ? "border-brand bg-brand-soft text-brand-strong"
                    : "border-line bg-surface-muted"
                }`}
              >
                <CardFace
                  card={card}
                  colorVowels={data.colorVowels}
                  quran={data.quran}
                  short={short}
                />
                {showTransliteration && (
                  <span dir="ltr" className="text-sm text-ink-muted italic">
                    {card.transliteration}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <p aria-live="polite" className="min-h-6 text-center">
        {chosen && !data.flipCards && !data.splitWords && (
          <>
            <strong>{chosen.transliteration}</strong>
            {chosen.meaning && <> – „{chosen.meaning}“</>}
            {!soundOfText(chosen.text) && (
              <span className="text-sm text-ink-subtle">
                {" "}
                (noch keine Aufnahme)
              </span>
            )}
          </>
        )}
      </p>

      {!data.hideQuiz && (
        <Button
          type="button"
          onClick={() => startCheck(order)}
          className="self-start"
        >
          Quiz
        </Button>
      )}
    </div>
  );
}

/**
 * Karte zum Umdrehen: vorne nur der arabische Text, hinten Umschrift,
 * Bedeutung und Abspielknopf (je Wort einer). Die verdeckte Seite ist `inert`
 * – Tastatur und Screenreader erreichen nur die sichtbare.
 */
function FlipCard({
  card,
  position,
  flipped,
  onFlip,
  colorVowels,
  quran,
  words,
  soundOfText,
  short,
}: {
  card: ReadingCard;
  position: number;
  flipped: boolean;
  onFlip: () => void;
  colorVowels: boolean;
  quran: boolean;
  words: { text: string; transliteration: string }[];
  soundOfText: (text: string) => string | undefined;
  short: boolean;
}) {
  const face =
    "col-start-1 row-start-1 flex w-full flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-3 backface-hidden";
  return (
    <li className="flex perspective-distant">
      <div
        data-flipped={flipped ? "true" : undefined}
        className={`grid w-full transition-transform duration-500 ease-out transform-3d motion-reduce:transition-none ${
          flipped ? "rotate-y-180" : ""
        }`}
      >
        <button
          type="button"
          onClick={onFlip}
          inert={flipped}
          aria-label={`Karte ${position + 1}: ${card.text} – umdrehen`}
          className={`${face} border-line bg-surface-muted transition-colors hover:border-brand`}
        >
          <CardFace
            card={card}
            colorVowels={colorVowels}
            quran={quran}
            short={short}
          />
        </button>
        <div
          inert={!flipped}
          className={`${face} relative rotate-y-180 border-brand bg-brand-soft`}
        >
          {/* Antippen der Rückseite dreht zurück (Fläche über der ganzen
              Karte); die Abspielknöpfe liegen darüber (relative z-10). */}
          <button
            type="button"
            onClick={onFlip}
            aria-label={`Karte ${position + 1} zurückdrehen`}
            className="absolute inset-0 rounded-2xl focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          />
          <span
            lang="ar"
            dir="rtl"
            className={`arabic text-2xl leading-[1.9] text-ink-muted ${quran ? "quran" : ""}`}
          >
            {card.text}
          </span>
          <strong dir="ltr" className="text-lg text-brand-strong">
            {card.transliteration}
          </strong>
          {card.meaning && (
            <span className="text-sm text-ink-muted">„{card.meaning}“</span>
          )}
          <span
            dir="rtl"
            className="relative z-10 flex flex-wrap justify-center gap-2"
          >
            {words.map((word) => (
              <AudioButton
                key={word.text}
                src={soundOfText(word.text)}
                label={`${word.transliteration || word.text} anhören`}
                size="sm"
              />
            ))}
          </span>
        </div>
      </div>
    </li>
  );
}

/** Kurze Texte (einzelne Buchstaben, Silben) groß, Wörter etwas kleiner. */
const isShort = (text: string) =>
  text
    .split(/\s+/u)
    .every((word) => [...word.replace(/\p{M}/gu, "")].length <= 2);

/**
 * Schriftgröße für die ganze Tafel: groß nur, wenn ALLE Karten kurz sind.
 * Sonst stünden in einer Tafel große und kleine Wörter (und verschieden hohe
 * Kästchen) nebeneinander – so gewünscht seit 01.12.2026.
 */
export const allShort = (cards: { text: string }[]) =>
  cards.every((card) => isShort(card.text));

/** Eine Karte: optional zuerst die Teile getrennt, darunter das ganze Wort. */
function CardFace({
  card,
  colorVowels,
  quran = false,
  large = false,
  short,
}: {
  card: ReadingCard;
  colorVowels: boolean;
  /** Große Schrift (alle Karten der Tafel kurz, siehe `allShort`). */
  short: boolean;
  /** Mushaf-Schrift (Amiri Quran) für Qur'an-Text. */
  quran?: boolean;
  large?: boolean;
}) {
  const wordSize = large
    ? short
      ? "text-7xl leading-[1.7]"
      : "text-5xl leading-[1.8]"
    : short
      ? "text-5xl leading-[1.8]"
      : "text-3xl leading-[1.9]";
  return (
    <span className="flex flex-col items-center">
      {card.parts.length > 0 && (
        <span
          lang="ar"
          dir="rtl"
          aria-hidden="true"
          className={`arabic flex flex-wrap justify-center gap-x-2 text-ink-muted ${
            large ? "text-4xl leading-[1.8]" : "text-2xl leading-[1.9]"
          }`}
        >
          {card.parts.map((part, index) => (
            <span key={index}>{part}</span>
          ))}
        </span>
      )}
      {card.parts.length > 0 && (
        <span aria-hidden="true" className="text-sm text-ink-subtle">
          ↓
        </span>
      )}
      <HighlightedArabic
        text={card.text}
        colorVowels={colorVowels}
        marks={card.marks}
        className={`arabic text-center break-words ${wordSize} ${quran ? "quran" : ""}`}
      />
    </span>
  );
}

/**
 * Quiz: Karte lesen → aufdecken (Umschrift + Aufnahme) → „Kann ich“
 * oder „Nochmal“. Am Ende lassen sich nur die „Nochmal“-Karten wiederholen.
 */
function SelfCheck({
  cards,
  indices,
  colorVowels,
  quran,
  wordsOf,
  soundOfText,
  play,
  onRepeat,
}: {
  cards: ReadingCard[];
  /** Indizes der Karten in der ganzen Tafel (für die Wiederholung). */
  indices: number[];
  colorVowels: boolean;
  quran: boolean;
  wordsOf: (card: ReadingCard) => { text: string; transliteration: string }[];
  soundOfText: (text: string) => string | undefined;
  play: (card: ReadingCard) => void;
  onRepeat: (indices: number[]) => void;
}) {
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [again, setAgain] = useState<number[]>([]);

  const card = cards[position];

  if (!card) {
    const known = cards.length - again.length;
    return (
      <div className="flex flex-col items-start gap-4" aria-live="polite">
        <p className="text-lg font-medium">
          {known} von {cards.length} Karten konntest du schon.
        </p>
        {again.length > 0 ? (
          <>
            <p className="text-sm text-ink-muted">
              Diese übst du am besten noch einmal:
            </p>
            <ul
              dir="rtl"
              aria-label="Nochmal üben"
              className="flex flex-wrap gap-2"
            >
              {again.map((index) => {
                const missed = cards[indices.indexOf(index)]!;
                return (
                  <li
                    key={index}
                    lang="ar"
                    className="arabic rounded-xl bg-surface-muted px-3 text-2xl leading-[1.9]"
                  >
                    {missed.text}
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="text-sm text-ink-muted">Sehr gut – alle gekonnt!</p>
        )}
        {again.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => onRepeat(again)}>
              Nur diese wiederholen
            </Button>
          </div>
        )}
      </div>
    );
  }

  function rate(knows: boolean) {
    if (!knows) {
      setAgain((current) => [...current, indices[position]!]);
    }
    stopAudio();
    setRevealed(false);
    setPosition(position + 1);
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Zurück geht über „Zurück zur Lektion“ in der Fokus-Leiste darüber. */}
      <p className="text-sm text-ink-muted">
        Karte {position + 1} von {cards.length}
      </p>
      {colorVowels && <VowelLegend />}
      <div
        data-testid="reading-check-card"
        className="flex flex-col items-center gap-2 rounded-2xl bg-surface-muted px-4 py-6"
      >
        <CardFace
          card={card}
          colorVowels={colorVowels}
          quran={quran}
          large
          short={allShort(cards)}
        />
        <p aria-live="polite" className="min-h-7 text-lg">
          {revealed && (
            <>
              <strong>{card.transliteration}</strong>
              {card.meaning && <> – „{card.meaning}“</>}
            </>
          )}
        </p>
      </div>
      {!revealed ? (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm text-ink-muted">
            Lies die Karte laut – dann deck auf.
          </p>
          <Button
            type="button"
            onClick={() => {
              setRevealed(true);
              play(card);
            }}
          >
            Aufdecken
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {wordsOf(card).map((word) => (
            <AudioButton
              key={word.text}
              src={soundOfText(word.text)}
              label={`${word.transliteration || word.text} anhören`}
              size="sm"
            />
          ))}
          <Button type="button" variant="secondary" onClick={() => rate(false)}>
            Nochmal
          </Button>
          <Button type="button" onClick={() => rate(true)}>
            Kann ich
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Eine Silbe auf einer Karte mit mehreren Silben („بَ بِ بُ“). Jede Silbe steht
 * auf einem eigenen hellen Feld (ohne Rahmen) – so sieht man, dass jede für
 * sich antippbar ist; dazu ein Lautsprecher je Karte. Darüberfahren = feiner
 * Rand, während der Ton läuft = Rand in der Akzentfarbe. Ohne Aufnahme blass
 * und deaktiviert. (Ausprobiert: Rahmen + Lautsprecher je Silbe = zu voll;
 * ganz ohne Feld = man erkennt die einzelnen Knöpfe nicht.)
 */
function SyllableButton({
  text,
  transliteration,
  src,
  showTransliteration,
  colorVowels,
  quran,
  onPlay,
}: {
  text: string;
  transliteration: string;
  src: string | undefined;
  showTransliteration: boolean;
  colorVowels: boolean;
  quran: boolean;
  onPlay: () => void;
}) {
  const { state, toggle } = useAudioToggle(src);
  const missing = !src;
  const busy = state === "playing" || state === "loading";
  return (
    <button
      type="button"
      onClick={() => {
        onPlay();
        void toggle();
      }}
      disabled={missing}
      aria-label={`${text} anhören${missing ? " (noch keine Aufnahme)" : ""}`}
      aria-pressed={busy}
      title={missing ? "Noch keine Aufnahme" : undefined}
      className={`flex min-w-10 flex-col items-center justify-center rounded-xl bg-surface px-1.5 pb-1 transition focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none enabled:cursor-pointer enabled:hover:ring-1 enabled:hover:ring-line-strong disabled:cursor-not-allowed disabled:opacity-40 sm:px-2 ${
        busy ? "ring-2 ring-brand" : ""
      }`}
    >
      <HighlightedArabic
        text={text}
        colorVowels={colorVowels}
        marks={[]}
        className={`arabic text-3xl leading-[1.8] sm:text-4xl ${quran ? "quran" : ""}`}
      />
      {showTransliteration && (
        <span dir="ltr" className="text-xs leading-none text-ink-muted italic">
          {transliteration}
        </span>
      )}
    </button>
  );
}
