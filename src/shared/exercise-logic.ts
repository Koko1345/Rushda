// Reine Logik der Übungen (ohne React): Fragen erzeugen, Texte für die Aussprache
// sammeln. Liegt in `shared`, damit Website, Server und eine spätere App dieselben
// Regeln nutzen – und damit sie sich ohne Browser testen lässt.

import {
  type ArabicLetter,
  letterById,
  letterForms,
  type LetterPosition,
  letterPositions,
} from "@/shared/arabic-letters";
import {
  type ExerciseContent,
  type HarakatReadingData,
  type LetterRecognitionData,
  readingCardWords,
  type SyllableWord,
} from "@/shared/schemas/exercises";

/** Zufallsquelle: Zahl in [0, 1). In Tests ersetzbar, damit Ergebnisse feststehen. */
export type Random = () => number;

/** Mischt eine Kopie der Liste (Fisher-Yates). */
export function shuffle<T>(
  items: readonly T[],
  random: Random = Math.random,
): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/**
 * Feste Zufallsfolge aus einem Text (gleicher Text → gleiche Folge). So mischt
 * der Server beim ersten Zeichnen genauso wie der Browser – sonst passt das
 * HTML nicht zusammen („hydration mismatch“). Verfahren: FNV-1a-Hash als
 * Startwert, danach mulberry32.
 */
export function seededRandom(seed: string): Random {
  let state = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 0x01000193);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Wie viele Antworten zur Wahl stehen (inkl. der richtigen). */
export const optionCount = 4;

// ── Buchstaben erkennen ──────────────────────────────────────────────────

export type LetterQuestion = {
  letter: ArabicLetter;
  /** Hören (Aussprache → Buchstabe) statt Sehen (Buchstabe → Name). */
  hearing: boolean;
  /** Was gezeigt wird (bei FORM_TO_NAME), z. B. „ـبـ“. */
  shown: string;
  position: LetterPosition;
  /** Antwortmöglichkeiten (Buchstaben), gemischt; enthält `letter`. */
  options: ArabicLetter[];
};

/**
 * Erzeugt `questionCount` Fragen. Jeder Buchstabe kommt möglichst gleich oft
 * dran, nie zweimal direkt hintereinander (wenn vermeidbar).
 */
export function buildLetterQuestions(
  // `groups` optional: ältere gespeicherte Übungen haben noch keine.
  data: Omit<LetterRecognitionData, "groups"> & { groups?: string[][] },
  random: Random = Math.random,
): LetterQuestion[] {
  const letters = data.letters.flatMap((id) => {
    const letter = letterById(id);
    return letter ? [letter] : [];
  });
  if (letters.length < 2) {
    return [];
  }

  // Reihenfolge: gemischte Runden über alle Buchstaben.
  const sequence: ArabicLetter[] = [];
  while (sequence.length < data.questionCount) {
    let round = shuffle(letters, random);
    if (round[0] === sequence.at(-1)) {
      round = [...round.slice(1), round[0]!];
    }
    sequence.push(...round);
  }

  // Gemischt: genau die Hälfte (abgerundet) der Fragen zum Hören, zufällig verteilt.
  const hearingFlags =
    data.mode === "MIXED"
      ? shuffle(
          Array.from(
            { length: data.questionCount },
            (_, i) => i < Math.floor(data.questionCount / 2),
          ),
          random,
        )
      : null;

  return sequence.slice(0, data.questionCount).map((letter, index) => {
    const hearing = hearingFlags
      ? hearingFlags[index]!
      : data.mode === "SOUND_TO_LETTER";
    const position: LetterPosition = data.allForms
      ? letterPositions[Math.floor(random() * letterPositions.length)]!
      : "isolated";
    // Zuerst die Buchstaben aus derselben Gruppe (leicht verwechselbar),
    // dann mit anderen auffüllen.
    const group = data.groups?.find((g) => g.includes(letter.id)) ?? [];
    const others = letters.filter((other) => other !== letter);
    const distractors = [
      ...shuffle(
        others.filter((other) => group.includes(other.id)),
        random,
      ),
      ...shuffle(
        others.filter((other) => !group.includes(other.id)),
        random,
      ),
    ].slice(0, optionCount - 1);
    return {
      letter,
      hearing,
      shown: letterForms(letter)[position],
      position,
      options: shuffle([letter, ...distractors], random),
    };
  });
}

// ── Harakat lesen ────────────────────────────────────────────────────────

export type HarakatQuestion = {
  text: string;
  answer: string;
  /** Umschriften zur Wahl, gemischt; enthält `answer`. */
  options: string[];
};

/**
 * Bei einer einfachen Silbe (Mitlaut + kurzer Vokal, z. B. „ba“, „dscha“, „ʾu“)
 * derselbe Mitlaut mit den beiden anderen kurzen Vokalen: „ba“ → „bi“, „bu“.
 * Sonst (Wörter, lange Vokale …) keine.
 */
export function vowelSiblings(transliteration: string): string[] {
  const match = /^([^aeiouāīūäöüAEIOU\s]+)([aiu])$/.exec(transliteration);
  if (!match) return [];
  const [, consonant, vowel] = match;
  return ["a", "i", "u"]
    .filter((other) => other !== vowel)
    .map((other) => `${consonant}${other}`);
}

/**
 * Falsche Antworten: zuerst derselbe Buchstabe mit den anderen Vokalen
 * (sonst ließe sich die Antwort am Buchstaben erraten, ohne die Ḥaraka zu
 * lesen – z. B. wenn jeder Buchstabe nur einmal vorkommt), dann zufällig
 * andere Silben der Übung.
 */
export function buildHarakatQuestions(
  data: HarakatReadingData,
  random: Random = Math.random,
): HarakatQuestion[] {
  return shuffle(data.items, random).map((item) => {
    const siblings = vowelSiblings(item.transliteration);
    const others = shuffle(
      data.items
        .map((other) => other.transliteration)
        .filter(
          (other) =>
            other !== item.transliteration && !siblings.includes(other),
        ),
      random,
    );
    const distractors = [...siblings, ...others].slice(0, optionCount - 1);
    return {
      text: item.text,
      answer: item.transliteration,
      options: shuffle([item.transliteration, ...distractors], random),
    };
  });
}

// ── Wort Silbe für Silbe ─────────────────────────────────────────────────

/** Das ganze Wort aus seinen Silben. */
export function wordOf(word: Pick<SyllableWord, "syllables">): string {
  return word.syllables.join("");
}

/**
 * Silben aus einer Eingabe der Verwaltung: getrennt durch Bindestrich,
 * Schrägstrich, senkrechten Strich, Mittelpunkt oder Leerzeichen.
 * „كَ-تَ-بَ“ → ["كَ", "تَ", "بَ"].
 */
export function splitSyllableInput(input: string): string[] {
  return input
    .split(/[-–—/|·\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

// ── Aussprache ───────────────────────────────────────────────────────────

/** Ein Text, für den eine Aufnahme gebraucht wird – mit Umschrift, wenn bekannt. */
export type AudioEntry = { text: string; transliteration?: string };

/**
 * Wie `exerciseAudioTexts`, aber mit Umschrift. Hilft beim Hochladen vieler
 * Aufnahmen: Eine Datei „kataba.mp3“ findet so ihren Text „كَتَبَ“.
 * Einzelne Silben aus „Wort Silbe für Silbe“ haben keine eigene Umschrift.
 */
export function exerciseAudioEntries(exercise: ExerciseContent): AudioEntry[] {
  switch (exercise.type) {
    case "LETTER_RECOGNITION":
      return exercise.data.letters.flatMap((id) => {
        const letter = letterById(id);
        return letter
          ? [{ text: letter.char, transliteration: letter.name }]
          : [];
      });
    case "HARAKAT_READING":
      return exercise.data.items.map((item) => ({ ...item }));
    case "SYLLABLE_READING":
      return exercise.data.words.flatMap((word) => [
        ...word.syllables.map((text) => ({ text })),
        { text: wordOf(word), transliteration: word.transliteration },
      ]);
    case "TEXT_READING":
      return exercise.data.lines.flatMap((line) => [
        ...line.words.map(({ text, transliteration }) => ({
          text,
          transliteration,
        })),
        {
          text: lineText(line),
          transliteration: line.words
            .map((word) => word.transliteration)
            .join(" "),
        },
      ]);
    case "READING_GRID":
      return exercise.data.cards.flatMap((card) =>
        readingCardWords(card, exercise.data.splitWords),
      );
  }
}

/** Alle arabischen Texte einer Übung, für die eine Aufnahme abgespielt wird. */
export function exerciseAudioTexts(exercise: ExerciseContent): string[] {
  switch (exercise.type) {
    case "LETTER_RECOGNITION":
      return exercise.data.letters.flatMap((id) => {
        const letter = letterById(id);
        return letter ? [letter.char] : [];
      });
    case "HARAKAT_READING":
      return exercise.data.items.map((item) => item.text);
    case "SYLLABLE_READING":
      return exercise.data.words.flatMap((word) => [
        ...word.syllables,
        wordOf(word),
      ]);
    case "TEXT_READING":
      return exercise.data.lines.flatMap((line) => [
        ...line.words.map((word) => word.text),
        lineText(line),
      ]);
    case "READING_GRID":
      // Nur die ganzen Karten – die Teile (meist einzelne Buchstaben) werden
      // nur gezeigt, nicht abgespielt. Bei „Wörter einzeln“ jedes Wort.
      return exercise.data.cards.flatMap((card) =>
        readingCardWords(card, exercise.data.splitWords).map(
          (word) => word.text,
        ),
      );
  }
}

// ── Lesetafel ────────────────────────────────────────────────────────────

/**
 * Reihenfolge der Karten als Indizes: wie angelegt oder gemischt. Gemischt
 * steht nie die erste Karte der Tafel vorn (wenn vermeidbar) – sonst sähe
 * „gemischt“ gelegentlich wie „der Reihe nach“ aus.
 */
export function readingOrder(
  count: number,
  shuffled: boolean,
  random: Random = Math.random,
): number[] {
  const indices = Array.from({ length: count }, (_, index) => index);
  if (!shuffled || count < 2) {
    return indices;
  }
  const result = shuffle(indices, random);
  if (result[0] === 0) {
    [result[0], result[1]] = [result[1]!, result[0]!];
  }
  return result;
}

/**
 * Karten aus einem eingefügten Text der Verwaltung, eine pro Zeile:
 * „Arabisch | Umschrift | Bedeutung | Teile | Markierung“ (die letzten drei
 * optional). Teile mit Leerzeichen trennen: „دَرَجَ | daraja | | دَ رَ جَ“.
 * Markierung = Nummern der Buchstaben ab 1, z. B. „قَالَ | qāla | | | 2“
 * (gespeichert ab 0; Unsinn wie „x“ wird NaN – der Server meldet ihn).
 * Leere Zeilen werden übersprungen; fehlt die Umschrift, bleibt sie leer –
 * der Server meldet dann genau diese Karte.
 */
export function parseReadingCardLines(input: string): {
  text: string;
  transliteration: string;
  meaning: string;
  parts: string[];
  marks: number[];
}[] {
  return input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [
        text = "",
        transliteration = "",
        meaning = "",
        parts = "",
        marks = "",
      ] = line.split("|").map((field) => field.trim());
      return {
        text,
        transliteration,
        meaning,
        parts: parts === "" ? [] : parts.split(/\s+/),
        marks:
          marks === "" ? [] : marks.split(/[\s,;]+/).map((n) => Number(n) - 1),
      };
    });
}

/** Eine ganze Zeile (Satz/Vers) als Text – Schlüssel für ihre Aufnahme. */
export function lineText(line: { words: readonly { text: string }[] }): string {
  return line.words.map((word) => word.text).join(" ");
}

/** Bewertung am Ende, z. B. „8 von 10 richtig“. */
export function scoreText(correct: number, total: number): string {
  return `${correct} von ${total} richtig`;
}

// ── Runden mit Wiederholung ──────────────────────────────────────────────
// Falsch beantwortete Fragen kommen am Ende noch einmal (gemischt) – so
// lange, bis jede Frage einmal richtig beantwortet wurde. Das Ergebnis zählt
// den ersten Durchgang.

export type RoundsState<Q> = {
  /** Fragen der aktuellen Runde. */
  queue: Q[];
  index: number;
  /** 1 = erster Durchgang, ab 2 = Wiederholung. */
  round: number;
  /** In dieser Runde falsch beantwortet (kommen in der nächsten wieder). */
  wrong: Q[];
  firstCorrect: number;
  firstTotal: number;
  finished: boolean;
};

export function startRounds<Q>(questions: Q[]): RoundsState<Q> {
  return {
    queue: questions,
    index: 0,
    round: 1,
    wrong: [],
    firstCorrect: 0,
    firstTotal: questions.length,
    finished: questions.length === 0,
  };
}

/** Antwort auf die aktuelle Frage merken. */
export function recordAnswer<Q>(
  state: RoundsState<Q>,
  correct: boolean,
): RoundsState<Q> {
  const question = state.queue[state.index];
  if (question === undefined) return state;
  return {
    ...state,
    wrong: correct ? state.wrong : [...state.wrong, question],
    firstCorrect: state.firstCorrect + (correct && state.round === 1 ? 1 : 0),
  };
}

/** Zur nächsten Frage – am Ende einer Runde die falschen noch einmal. */
export function nextQuestion<Q>(
  state: RoundsState<Q>,
  prepare: (question: Q) => Q = (question) => question,
  random: Random = Math.random,
): RoundsState<Q> {
  if (state.index < state.queue.length - 1) {
    return { ...state, index: state.index + 1 };
  }
  if (state.wrong.length > 0) {
    return {
      ...state,
      queue: shuffle(state.wrong, random).map(prepare),
      index: 0,
      round: state.round + 1,
      wrong: [],
    };
  }
  return { ...state, finished: true };
}
