import type { QuizQuestion } from "@/shared/schemas/quizzes";

// Bewusst NICHT in quiz-form.tsx: Funktionen aus einer "use client"-Datei kann
// eine Server-Komponente nicht aufrufen (sie bekommt dort nur eine Referenz).

/** Leere Frage mit zwei leeren Antworten. */
export function emptyQuestion(
  id: string,
  optionIds: [string, string],
): QuizQuestion {
  return {
    id,
    prompt: "",
    options: optionIds.map((optionId) => ({ id: optionId, text: "" })),
    correctOptionId: "",
    explanation: "",
  };
}
