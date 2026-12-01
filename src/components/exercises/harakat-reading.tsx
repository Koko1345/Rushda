"use client";

import { useState } from "react";
import { AudioButton } from "@/components/audio/audio-button";
import { playAudio } from "@/components/audio/player";
import { ArabicText } from "@/components/mixed-text";
import {
  buildHarakatQuestions,
  type HarakatQuestion,
  shuffle,
} from "@/shared/exercise-logic";
import { pronunciationKey } from "@/shared/harakat";
import type { HarakatReadingData } from "@/shared/schemas/exercises";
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
 * Silbe mit Harakat lesen → richtige Lesung wählen → Aussprache hören.
 * Falsch Beantwortetes kommt am Ende noch einmal, bis alles sitzt.
 */
export function HarakatReadingPlayer({
  data,
  audio,
}: {
  data: HarakatReadingData;
  audio: AudioMap;
}) {
  const rounds = useRetryRounds<HarakatQuestion>(
    () => buildHarakatQuestions(data),
    (q) => ({ ...q, options: shuffle(q.options) }),
  );
  const [chosen, setChosen] = useState<string | null>(null);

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

  const sound = audio[pronunciationKey(question.text)];
  function answer(option: string) {
    setChosen(option);
    rounds.record(option === question!.answer);
    // Nach der Antwort die richtige Aussprache vorspielen.
    if (sound) {
      playAudio(sound).catch(() => {});
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Progress
        index={state.index}
        total={state.queue.length}
        round={state.round}
      />
      <div className="flex flex-col items-center gap-1">
        <p className="font-medium">Wie liest man das?</p>
        <span data-testid="exercise-prompt">
          <ArabicText size="display">{question.text}</ArabicText>
        </span>
      </div>
      <div
        className="grid grid-cols-2 gap-3"
        role="group"
        aria-label="Antworten"
      >
        {question.options.map((option) => (
          <OptionButton
            key={option}
            onClick={() => answer(option)}
            state={optionState(option, question.answer, chosen)}
          >
            {option}
          </OptionButton>
        ))}
      </div>
      {chosen !== null && (
        <Feedback
          key={`${state.round}-${state.index}`}
          correct={chosen === question.answer}
          solution={<strong>{question.answer}</strong>}
          nextLabel={rounds.nextLabel(chosen === question.answer)}
          onNext={() => {
            rounds.next();
            setChosen(null);
          }}
        >
          <AudioButton
            src={sound}
            label={`Aussprache von ${question.answer} anhören`}
            size="sm"
          />
        </Feedback>
      )}
    </div>
  );
}
