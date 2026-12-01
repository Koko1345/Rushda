import {
  exerciseTypeLabels,
  type ViewerExercise,
} from "@/shared/schemas/exercises";
import { FocusFrame } from "@/components/focus/focus-frame";
import { MixedText } from "@/components/mixed-text";
import type { AudioMap } from "@/shared/schemas/pronunciations";
import { HarakatReadingPlayer } from "./harakat-reading";
import { LetterRecognitionPlayer } from "./letter-recognition";
import { ReadingGridPlayer } from "./reading-grid";
import { SyllableReadingPlayer } from "./syllable-reading";
import { TextReadingPlayer } from "./text-reading";

// Übungen einer Lektion. Die Antworten prüft der Browser – es sind Übungen,
// keine Prüfungen; Ergebnisse speichern kommt mit den Quizzen (Phase 5).

function Player({
  exercise,
  audio,
}: {
  exercise: ViewerExercise;
  audio: AudioMap;
}) {
  switch (exercise.type) {
    case "LETTER_RECOGNITION":
      return <LetterRecognitionPlayer data={exercise.data} audio={audio} />;
    case "HARAKAT_READING":
      return <HarakatReadingPlayer data={exercise.data} audio={audio} />;
    case "SYLLABLE_READING":
      return <SyllableReadingPlayer data={exercise.data} audio={audio} />;
    case "TEXT_READING":
      return <TextReadingPlayer data={exercise.data} audio={audio} />;
    case "READING_GRID":
      return <ReadingGridPlayer data={exercise.data} audio={audio} />;
  }
}

export function LessonExercises({
  exercises,
  audio,
}: {
  exercises: ViewerExercise[];
  audio: AudioMap;
}) {
  if (exercises.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="uebungen" className="flex flex-col gap-5">
      <h2 id="uebungen" className="section-title">
        Übungen
      </h2>
      {exercises.map((exercise) => (
        <section
          key={exercise.id}
          aria-labelledby={`uebung-${exercise.id}`}
          className="card flex flex-col gap-5 p-5 sm:p-7"
        >
          <header className="focus-keep flex flex-col gap-1">
            <p className="eyebrow">{exerciseTypeLabels[exercise.type]}</p>
            <h3
              id={`uebung-${exercise.id}`}
              className="font-display text-xl font-medium text-ink"
            >
              {/* Arabisches im Titel (z. B. „ب bis ز“) bekommt lang/dir. */}
              <MixedText text={exercise.title} />
            </h3>
          </header>
          {/* Quiz-Teile der Spieler laufen im Fokus-Modus (Rest der Lektion ausgeblendet). */}
          <FocusFrame label="Übung">
            <Player exercise={exercise} audio={audio} />
          </FocusFrame>
        </section>
      ))}
    </section>
  );
}
