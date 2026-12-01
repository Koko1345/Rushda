"use client";

import { useState } from "react";
import { AudioButton } from "@/components/audio/audio-button";
import { playAudio } from "@/components/audio/player";
import { ArabicText } from "@/components/mixed-text";
import { positionLabels } from "@/shared/arabic-letters";
import {
  buildLetterQuestions,
  type LetterQuestion,
  shuffle,
} from "@/shared/exercise-logic";
import { pronunciationKey } from "@/shared/harakat";
import type { LetterRecognitionData } from "@/shared/schemas/exercises";
import type { AudioMap } from "@/shared/schemas/pronunciations";
import {
  Feedback,
  OptionButton,
  optionState,
  Progress,
  Result,
  StartButton,
  useRetryRounds,
} from "./quiz-parts";
import { useFocusMode } from "@/components/focus/focus-frame";

/**
 * „Welcher Buchstabe ist das?“ – sehen oder hören (oder gemischt), dann
 * wählen. Falsch Beantwortetes kommt am Ende noch einmal, bis alles sitzt.
 */
export function LetterRecognitionPlayer({
  data,
  audio,
}: {
  data: LetterRecognitionData;
  audio: AudioMap;
}) {
  // Fragen erst beim Start erzeugen (Zufall) – nicht beim Rendern auf dem
  // Server, sonst passten Server- und Browser-HTML nicht zusammen.
  const rounds = useRetryRounds<LetterQuestion>(
    () => buildLetterQuestions(data),
    // In der Wiederholung die Antworten neu mischen.
    (q) => ({ ...q, options: shuffle(q.options) }),
  );
  const [chosen, setChosen] = useState<string | null>(null);

  const soundOf = (char: string) => audio[pronunciationKey(char)];

  function start() {
    rounds.start();
    setChosen(null);
  }
  // Läuft die Übung, liegt sie im Fokus-Modus über der Seite.
  useFocusMode(rounds.state !== null, () => {
    rounds.reset();
    setChosen(null);
  });

  const { state, question } = rounds;
  if (!state) {
    return <StartButton onStart={start} />;
  }
  if (!question) {
    return (
      <Result
        correct={state.firstCorrect}
        total={state.firstTotal}
        retried={state.round > 1}
        onRestart={start}
      />
    );
  }

  const { letter, hearing } = question;
  function answer(optionId: string) {
    setChosen(optionId);
    rounds.record(optionId === letter.id);
    // Beim Sehen: zur Bestätigung den Namen vorspielen (der Klick erlaubt Ton).
    const src = soundOf(letter.char);
    if (!hearing && src) {
      playAudio(src).catch(() => {});
    }
  }

  const sound = soundOf(letter.char);
  return (
    <div className="flex flex-col gap-4">
      <Progress
        index={state.index}
        total={state.queue.length}
        round={state.round}
      />
      {hearing ? (
        <div className="flex flex-col items-center gap-2">
          <p className="font-medium">Welchen Buchstaben hörst du?</p>
          <AudioButton src={sound} label="Aussprache anhören" size="lg" />
          {!sound && (
            // Ohne Aufnahme bleibt die Frage lösbar: dann mit dem Namen.
            <p className="text-sm text-ink-muted">
              Aufnahme fehlt noch – der Buchstabe heißt{" "}
              <strong>{letter.name}</strong>.
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1">
          <p className="font-medium">Welcher Buchstabe ist das?</p>
          <span data-testid="exercise-prompt">
            <ArabicText size="display" className="text-center">
              {question.shown}
            </ArabicText>
          </span>
          {question.position !== "isolated" && (
            <p className="text-sm text-ink-muted">
              (Form {positionLabels[question.position]})
            </p>
          )}
        </div>
      )}

      <div
        dir={hearing ? "rtl" : undefined}
        className="grid grid-cols-2 gap-3"
        role="group"
        aria-label="Antworten"
      >
        {question.options.map((option) => (
          <OptionButton
            key={option.id}
            onClick={() => answer(option.id)}
            state={optionState(option.id, letter.id, chosen)}
          >
            {hearing ? (
              <ArabicText size="lg">{option.char}</ArabicText>
            ) : (
              option.name
            )}
          </OptionButton>
        ))}
      </div>

      {chosen !== null && (
        <Feedback
          key={`${state.round}-${state.index}`}
          correct={chosen === letter.id}
          solution={
            <>
              {letter.name} <ArabicText>{letter.char}</ArabicText>
            </>
          }
          nextLabel={rounds.nextLabel(chosen === letter.id)}
          onNext={() => {
            rounds.next();
            setChosen(null);
          }}
        >
          <AudioButton
            src={sound}
            label={`Name von ${letter.name} anhören`}
            size="sm"
          />
        </Feedback>
      )}
    </div>
  );
}
