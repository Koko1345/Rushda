"use client";

import Link from "next/link";
import { type ComponentProps, useId, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { FormMessage } from "@/components/form-message";
import { useHarakatKeys } from "@/components/harakat-keys";
import { HighlightedArabic } from "@/components/highlighted-arabic";
import { ArabicText } from "@/components/mixed-text";
import { containsArabic } from "@/shared/arabic";
import { letterClusters } from "@/shared/harakat";
import { arabicLetters } from "@/shared/arabic-letters";
import { splitSyllableInput, wordOf } from "@/shared/exercise-logic";
import type { FormState } from "@/shared/form-state";
import {
  exerciseTypeDescriptions,
  exerciseTypeLabels,
  letterRecognitionModeLabels,
  letterRecognitionModes,
  readingGridMaxCards,
} from "@/shared/schemas/exercises";
import {
  appendPastedCards,
  type CardRow,
  type Draft,
  draftToInput,
  emptyCard,
  emptyLine,
  type HarakatRow,
  type LineRow,
  rowKey,
  splitMeanings,
  splitWords,
  type WordRow,
} from "./exercise-draft";

const inputClass =
  "w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const arabicInputClass = `arabic ${inputClass} py-0`;

/** Harakat-Tastatur + arabische Eingabefelder (siehe components/harakat-keys). */
function useArabicFields() {
  const { bind, keys } = useHarakatKeys();
  const arabicInput = (
    value: string,
    set: (value: string) => void,
  ): ComponentProps<"input"> => ({
    ...bind(value, set),
    lang: "ar",
    dir: "rtl",
    autoComplete: "off",
    className: arabicInputClass,
  });
  return { arabicInput, keys };
}

// ── Formular ─────────────────────────────────────────────────────────────

export function ExerciseForm({
  initialTitle,
  initialDraft,
  action,
  submitLabel,
  lessonHref,
}: {
  initialTitle: string;
  initialDraft: Draft;
  /** Server Action (an Lektion oder Übung gebunden). */
  action: (input: unknown) => Promise<FormState>;
  submitLabel: string;
  lessonHref: string;
}) {
  const id = useId();
  const [title, setTitle] = useState(initialTitle);
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [state, setState] = useState<FormState>({});
  const [pending, startTransition] = useTransition();
  const { arabicInput, keys } = useArabicFields();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      setState(await action(draftToInput(title, draft)));
    });
  }

  const dataErrors = [
    ...(state.fieldErrors?.data ?? []),
    ...(state.fieldErrors?.type ?? []),
  ];

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-1">
        <p className="text-sm text-ink-muted">
          <strong>{exerciseTypeLabels[draft.type]}:</strong>{" "}
          {exerciseTypeDescriptions[draft.type]}
        </p>
      </div>
      <FormMessage message={state.message} success={state.success} />

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-title`} className="text-sm font-medium">
          Titel
        </label>
        <input
          id={`${id}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          aria-invalid={state.fieldErrors?.title ? true : undefined}
          className={inputClass}
        />
        {state.fieldErrors?.title && (
          <p className="text-sm text-danger">
            {state.fieldErrors.title.join(" ")}
          </p>
        )}
      </div>

      {draft.type === "LETTER_RECOGNITION" && (
        <LetterRecognitionFields
          draft={draft}
          onChange={(change) => setDraft({ ...draft, ...change })}
        />
      )}
      {draft.type === "HARAKAT_READING" && (
        <>
          {keys}
          <HarakatFields
            items={draft.items}
            onChange={(items) =>
              setDraft((current) =>
                current.type === "HARAKAT_READING"
                  ? { ...current, items: items(current.items) }
                  : current,
              )
            }
            arabicInput={arabicInput}
          />
        </>
      )}
      {draft.type === "SYLLABLE_READING" && (
        <>
          {keys}
          <SyllableFields
            words={draft.words}
            onChange={(words) =>
              setDraft((current) =>
                current.type === "SYLLABLE_READING"
                  ? { ...current, words: words(current.words) }
                  : current,
              )
            }
            arabicInput={arabicInput}
          />
        </>
      )}

      {draft.type === "TEXT_READING" && (
        <>
          {keys}
          <TextFields
            draft={draft}
            onChange={(update) =>
              setDraft((current) =>
                current.type === "TEXT_READING" ? update(current) : current,
              )
            }
            arabicInput={arabicInput}
          />
        </>
      )}

      {draft.type === "READING_GRID" && (
        <>
          {keys}
          <ReadingGridFields
            draft={draft}
            onChange={(update) =>
              setDraft((current) =>
                current.type === "READING_GRID" ? update(current) : current,
              )
            }
            arabicInput={arabicInput}
          />
        </>
      )}

      {dataErrors.length > 0 && (
        <ul
          aria-label="Fehler in der Übung"
          className="list-disc ps-6 text-sm text-danger"
        >
          {dataErrors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Wird gespeichert …" : submitLabel}
        </Button>
        <Link href={lessonHref} className="text-sm underline">
          Zurück zur Lektion
        </Link>
        <Link href="/verwaltung/aussprache" className="text-sm underline">
          Fehlende Aufnahmen ansehen
        </Link>
      </div>
    </form>
  );
}

// ── Buchstaben erkennen ──────────────────────────────────────────────────

function LetterRecognitionFields({
  draft,
  onChange,
}: {
  draft: Extract<Draft, { type: "LETTER_RECOGNITION" }>;
  onChange: (change: Partial<typeof draft>) => void;
}) {
  const id = useId();
  const selected = new Set(draft.letters);
  const toggle = (letterId: string) =>
    onChange({
      // Reihenfolge wie im Alphabet, egal in welcher Reihenfolge angeklickt.
      letters: arabicLetters
        .map((letter) => letter.id)
        .filter((l) => (l === letterId ? !selected.has(l) : selected.has(l))),
    });

  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Art der Frage</legend>
        {letterRecognitionModes.map((mode) => (
          <label key={mode} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={`${id}-mode`}
              checked={draft.mode === mode}
              onChange={() => onChange({ mode })}
            />
            {letterRecognitionModeLabels[mode]}
          </label>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">
          Buchstaben ({draft.letters.length} gewählt, mindestens 2)
        </legend>
        <div className="flex gap-3 text-sm">
          <button
            type="button"
            className="underline"
            onClick={() =>
              onChange({ letters: arabicLetters.map((letter) => letter.id) })
            }
          >
            Alle
          </button>
          <button
            type="button"
            className="underline"
            onClick={() => onChange({ letters: [] })}
          >
            Keine
          </button>
        </div>
        <div dir="rtl" className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {arabicLetters.map((letter) => (
            <label
              key={letter.id}
              dir="ltr"
              className="flex cursor-pointer flex-col items-center rounded-xl border border-line-strong p-1 has-checked:border-brand has-checked:bg-brand-soft"
            >
              <ArabicText size="lg">{letter.char}</ArabicText>
              <span className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={selected.has(letter.id)}
                  onChange={() => toggle(letter.id)}
                />
                {letter.name}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.allForms}
          onChange={(event) => onChange({ allForms: event.target.checked })}
        />
        Auch Anfangs-, Mittel- und Endformen abfragen
      </label>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-groups`} className="text-sm font-medium">
          Verwechselbare Gruppen (optional)
        </label>
        <input
          id={`${id}-groups`}
          dir="rtl"
          lang="ar"
          value={draft.groups}
          onChange={(event) => onChange({ groups: event.target.value })}
          placeholder="س ص | ت ط | ك ق"
          className={`${inputClass} arabic`}
        />
        <p className="text-xs text-ink-muted">
          Gruppen mit „|“ trennen. Die falschen Antworten kommen dann zuerst aus
          derselben Gruppe – so steht bei س immer auch ص zur Wahl.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-count`} className="text-sm font-medium">
          Anzahl der Fragen
        </label>
        <input
          id={`${id}-count`}
          type="number"
          min={3}
          max={30}
          value={draft.questionCount}
          onChange={(event) => onChange({ questionCount: event.target.value })}
          className={`${inputClass} max-w-32`}
        />
      </div>
    </>
  );
}

// ── Harakat lesen ────────────────────────────────────────────────────────

type ArabicInputProps = (
  value: string,
  set: (value: string) => void,
) => ComponentProps<"input">;

function HarakatFields({
  items,
  onChange,
  arabicInput,
}: {
  items: HarakatRow[];
  onChange: (update: (items: HarakatRow[]) => HarakatRow[]) => void;
  arabicInput: ArabicInputProps;
}) {
  const setRow = (key: number, change: Partial<HarakatRow>) =>
    onChange((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">
        Silben (mindestens 2)
      </legend>
      <ol className="flex flex-col gap-2">
        {items.map((row, index) => (
          <li
            key={row.key}
            className="grid grid-cols-[1fr_1fr_auto] items-end gap-2"
          >
            <label className="flex flex-col gap-1 text-xs">
              Silbe {index + 1} (Arabisch)
              <input
                {...arabicInput(row.text, (text) => setRow(row.key, { text }))}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              Umschrift {index + 1}
              <input
                value={row.transliteration}
                onChange={(event) =>
                  setRow(row.key, { transliteration: event.target.value })
                }
                className={inputClass}
              />
            </label>
            <RemoveButton
              label={`Silbe ${index + 1} entfernen`}
              onClick={() =>
                onChange((rows) => rows.filter((r) => r.key !== row.key))
              }
            />
          </li>
        ))}
      </ol>
      <AddButton
        label="Silbe hinzufügen"
        onClick={() =>
          onChange((rows) => [
            ...rows,
            { key: rowKey(), text: "", transliteration: "" },
          ])
        }
      />
    </fieldset>
  );
}

// ── Wort Silbe für Silbe ─────────────────────────────────────────────────

function SyllableFields({
  words,
  onChange,
  arabicInput,
}: {
  words: WordRow[];
  onChange: (update: (words: WordRow[]) => WordRow[]) => void;
  arabicInput: ArabicInputProps;
}) {
  const setRow = (key: number, change: Partial<WordRow>) =>
    onChange((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">Wörter</legend>
      <p className="text-xs text-ink-muted">
        Silben mit Bindestrich trennen, z. B. „كَ-تَ-بَ“. Das ganze Wort
        entsteht daraus automatisch.
      </p>
      <ol className="flex flex-col gap-4">
        {words.map((row, index) => {
          const syllables = splitSyllableInput(row.syllables);
          return (
            <li
              key={row.key}
              className="flex flex-col gap-2 rounded-xl border border-line p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Wort {index + 1}</span>
                {syllables.length > 0 && (
                  <span className="text-sm text-ink-muted">
                    ergibt{" "}
                    <ArabicText size="lg">{wordOf({ syllables })}</ArabicText>
                  </span>
                )}
                <RemoveButton
                  label={`Wort ${index + 1} entfernen`}
                  onClick={() =>
                    onChange((rows) => rows.filter((r) => r.key !== row.key))
                  }
                />
              </div>
              <label className="flex flex-col gap-1 text-xs">
                Silben von Wort {index + 1}
                <input
                  {...arabicInput(row.syllables, (value) =>
                    setRow(row.key, { syllables: value }),
                  )}
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs">
                  Umschrift von Wort {index + 1}
                  <input
                    value={row.transliteration}
                    onChange={(event) =>
                      setRow(row.key, { transliteration: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  Bedeutung von Wort {index + 1} (optional)
                  <input
                    value={row.meaning}
                    onChange={(event) =>
                      setRow(row.key, { meaning: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
              </div>
            </li>
          );
        })}
      </ol>
      <AddButton
        label="Wort hinzufügen"
        onClick={() =>
          onChange((rows) => [
            ...rows,
            { key: rowKey(), syllables: "", transliteration: "", meaning: "" },
          ])
        }
      />
    </fieldset>
  );
}

// ── Sätze und Verse ──────────────────────────────────────────────────────

type TextDraft = Extract<Draft, { type: "TEXT_READING" }>;

function TextFields({
  draft,
  onChange,
  arabicInput,
}: {
  draft: TextDraft;
  onChange: (update: (draft: TextDraft) => TextDraft) => void;
  arabicInput: ArabicInputProps;
}) {
  const setRow = (key: number, change: Partial<LineRow>) =>
    onChange((current) => ({
      ...current,
      lines: current.lines.map((row) =>
        row.key === key ? { ...row, ...change } : row,
      ),
    }));
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">Sätze / Verse</legend>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.quran}
          onChange={(event) =>
            onChange((current) => ({ ...current, quran: event.target.checked }))
          }
          className="h-4 w-4 accent-[var(--brand-fill)]"
        />
        Qur’an-Text (Mushaf-Schrift und Versnummern)
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Quelle (optional), z. B. „Sūrat al-Fātiḥa (1:1–7)“
        <input
          value={draft.reference}
          maxLength={80}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              reference: event.target.value,
            }))
          }
          className={inputClass}
        />
      </label>
      <p className="text-xs text-ink-muted">
        Je Zeile: arabischen Text und Umschrift mit Leerzeichen zwischen den
        Wörtern – gleich viele Wörter. Bedeutungen der Wörter optional mit „|“
        trennen.
      </p>
      <ol className="flex flex-col gap-4">
        {draft.lines.map((row, index) => {
          const words = splitWords(row.arabic).length;
          const translits = splitWords(row.transliteration).length;
          const meanings = splitMeanings(row.meanings).length;
          const mismatch =
            words > 0 &&
            (translits !== words || (meanings > 0 && meanings !== words));
          return (
            <li
              key={row.key}
              className="flex flex-col gap-2 rounded-xl border border-line p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Zeile {index + 1}</span>
                <RemoveButton
                  label={`Zeile ${index + 1} entfernen`}
                  onClick={() =>
                    onChange((current) => ({
                      ...current,
                      lines: current.lines.filter((r) => r.key !== row.key),
                    }))
                  }
                />
              </div>
              <label className="flex flex-col gap-1 text-xs">
                Arabischer Text von Zeile {index + 1}
                <input
                  {...arabicInput(row.arabic, (value) =>
                    setRow(row.key, { arabic: value }),
                  )}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                Umschrift von Zeile {index + 1}
                <input
                  value={row.transliteration}
                  onChange={(event) =>
                    setRow(row.key, { transliteration: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              {mismatch && (
                <p className="text-xs text-danger">
                  {words} Wörter, aber {translits} Umschriften
                  {meanings > 0 ? ` und ${meanings} Bedeutungen` : ""} – bitte
                  angleichen.
                </p>
              )}
              <label className="flex flex-col gap-1 text-xs">
                Bedeutungen der Wörter von Zeile {index + 1} (optional, mit |
                getrennt)
                <input
                  value={row.meanings}
                  onChange={(event) =>
                    setRow(row.key, { meanings: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-[1fr_8rem]">
                <label className="flex flex-col gap-1 text-xs">
                  Übersetzung von Zeile {index + 1} (optional)
                  <input
                    value={row.translation}
                    onChange={(event) =>
                      setRow(row.key, { translation: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  Versnummer (optional)
                  <input
                    value={row.verse}
                    inputMode="numeric"
                    onChange={(event) =>
                      setRow(row.key, { verse: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
              </div>
            </li>
          );
        })}
      </ol>
      <AddButton
        label="Zeile hinzufügen"
        onClick={() =>
          onChange((current) => ({
            ...current,
            lines: [...current.lines, emptyLine()],
          }))
        }
      />
    </fieldset>
  );
}

// ── Lesetafel ────────────────────────────────────────────────────────────

type GridDraft = Extract<Draft, { type: "READING_GRID" }>;

function ReadingGridFields({
  draft,
  onChange,
  arabicInput,
}: {
  draft: GridDraft;
  onChange: (update: (draft: GridDraft) => GridDraft) => void;
  arabicInput: ArabicInputProps;
}) {
  const id = useId();
  const [pasted, setPasted] = useState("");
  const setRow = (key: number, change: Partial<CardRow>) =>
    onChange((current) => ({
      ...current,
      cards: current.cards.map((row) =>
        row.key === key ? { ...row, ...change } : row,
      ),
    }));

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">
        Karten ({draft.cards.length}, höchstens {readingGridMaxCards})
      </legend>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.startShuffled}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              startShuffled: event.target.checked,
            }))
          }
          className="h-4 w-4 accent-[var(--brand-fill)]"
        />
        Gemischt beginnen („in ungeordneter Reihenfolge lesen“)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.fixedOrder}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              fixedOrder: event.target.checked,
            }))
          }
          className="h-4 w-4 accent-[var(--brand-fill)]"
        />
        Nur der Reihe nach (ohne die Knöpfe „Der Reihe nach“/„Gemischt“)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.hideQuiz}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              hideQuiz: event.target.checked,
            }))
          }
          className="h-4 w-4 accent-[var(--brand-fill)]"
        />
        Ohne „Quiz“ (nur anhören und lesen)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.colorVowels}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              colorVowels: event.target.checked,
            }))
          }
          className="h-4 w-4 accent-[var(--brand-fill)]"
        />
        Vokale farbig (rot = a, grün = i, blau = u)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.quran}
          onChange={(event) =>
            onChange((current) => ({ ...current, quran: event.target.checked }))
          }
          className="h-4 w-4 accent-[var(--brand-fill)]"
        />
        Qur’an-Text (Mushaf-Schrift)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.flipCards}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              flipCards: event.target.checked,
            }))
          }
          className="h-4 w-4 accent-[var(--brand-fill)]"
        />
        Karten umdrehen (vorne ohne Umschrift und Ton, Antippen zeigt die
        Lösung)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.splitWords}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              splitWords: event.target.checked,
            }))
          }
          className="h-4 w-4 accent-[var(--brand-fill)]"
        />
        <span>
          Wörter einzeln (z. B. „
          <span lang="ar" dir="rtl" className="arabic">
            بَ بِ بُ
          </span>
          “ / „ba bi bu“ – jede Silbe mit eigenem Ton)
        </span>
      </label>

      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Mehrere Karten auf einmal einfügen
        </summary>
        <div className="mt-3 flex flex-col gap-2">
          <label htmlFor={`${id}-paste`} className="text-xs text-ink-muted">
            Eine Karte pro Zeile: <code>Arabisch | Umschrift</code>, optional{" "}
            <code>| Bedeutung | Teile | Markierung</code> (Teile mit Leerzeichen
            trennen; Markierung = Nummern der Buchstaben ab 1). Beispiele:{" "}
            <code>كَتَبَ | kataba | er schrieb</code>,{" "}
            <code>دَرَجَ | daraja | | دَ رَ جَ</code>,{" "}
            <code>قَالَ | qāla | er sagte | | 2</code>
          </label>
          <textarea
            id={`${id}-paste`}
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            rows={6}
            dir="auto"
            className={`${inputClass} font-mono text-sm`}
          />
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            disabled={pasted.trim() === ""}
            onClick={() => {
              onChange((current) => ({
                ...current,
                cards: appendPastedCards(current.cards, pasted),
              }));
              setPasted("");
            }}
          >
            Karten übernehmen
          </Button>
        </div>
      </details>

      <ol className="flex flex-col gap-3">
        {draft.cards.map((row, index) => (
          <li
            key={row.key}
            className="flex flex-col gap-2 rounded-xl border border-line p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Karte {index + 1}</span>
              <RemoveButton
                label={`Karte ${index + 1} entfernen`}
                onClick={() =>
                  onChange((current) => ({
                    ...current,
                    cards: current.cards.filter((r) => r.key !== row.key),
                  }))
                }
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs">
                Karte {index + 1} (Arabisch)
                <input
                  {...arabicInput(row.text, (text) =>
                    setRow(row.key, { text }),
                  )}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                Umschrift von Karte {index + 1}
                <input
                  value={row.transliteration}
                  onChange={(event) =>
                    setRow(row.key, { transliteration: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                Bedeutung von Karte {index + 1} (optional)
                <input
                  value={row.meaning}
                  onChange={(event) =>
                    setRow(row.key, { meaning: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                Teile von Karte {index + 1} (optional, mit Leerzeichen)
                <input
                  {...arabicInput(row.parts, (parts) =>
                    setRow(row.key, { parts }),
                  )}
                />
              </label>
            </div>
            <MarkPicker
              label={`Buchstaben markieren in Karte ${index + 1}`}
              text={row.text}
              marks={row.marks}
              colorVowels={draft.colorVowels}
              onChange={(marks) => setRow(row.key, { marks })}
            />
          </li>
        ))}
      </ol>
      <AddButton
        label="Karte hinzufügen"
        onClick={() =>
          onChange((current) => ({
            ...current,
            cards: [...current.cards, emptyCard()],
          }))
        }
      />
    </fieldset>
  );
}

/**
 * Buchstaben eines Wortes zum Antippen: Angetippte erscheinen in der
 * Merkfarbe. Darunter eine Vorschau, wie die Karte aussieht.
 */
function MarkPicker({
  label,
  text,
  marks,
  colorVowels,
  onChange,
}: {
  label: string;
  text: string;
  marks: number[];
  colorVowels: boolean;
  onChange: (marks: number[]) => void;
}) {
  const clusters = letterClusters(text.trim());
  if (clusters.length === 0 || !containsArabic(text)) {
    return null;
  }
  const valid = marks.filter((mark) => mark < clusters.length);
  const toggle = (index: number) =>
    onChange(
      valid.includes(index)
        ? valid.filter((mark) => mark !== index)
        : [...valid, index].sort((a, b) => a - b),
    );
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="group" aria-label={label} className="flex flex-col gap-1">
        <span className="text-xs">{label} (optional)</span>
        <div dir="rtl" className="flex flex-wrap gap-1">
          {clusters.map((cluster, index) =>
            cluster.trim() === "" ? null : (
              <button
                key={index}
                type="button"
                aria-pressed={valid.includes(index)}
                aria-label={`Buchstabe ${index + 1}: ${cluster}`}
                onClick={() => toggle(index)}
                className={`arabic min-w-11 rounded-lg border px-2 text-2xl leading-[1.8] ${
                  valid.includes(index)
                    ? "border-brand bg-brand-soft font-bold text-mark"
                    : "border-line-strong"
                }`}
              >
                {cluster}
              </button>
            ),
          )}
        </div>
      </div>
      {(valid.length > 0 || colorVowels) && (
        <span className="text-xs text-ink-muted">
          Vorschau:{" "}
          <HighlightedArabic
            text={text.trim()}
            colorVowels={colorVowels}
            marks={valid}
            className="arabic text-3xl leading-[1.9]"
          />
        </span>
      )}
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={onClick}
      className="self-start"
    >
      + {label}
    </Button>
  );
}

function RemoveButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="h-11 w-11 rounded-xl border border-line-strong text-ink-subtle hover:bg-danger-soft hover:text-danger"
    >
      ×
    </button>
  );
}
