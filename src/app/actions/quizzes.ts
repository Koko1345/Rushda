"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import {
  deleteQuiz,
  saveQuiz,
  submitQuizAttempt,
} from "@/server/services/quizzes";
import type { FormState } from "@/shared/form-state";
import type { QuizResult } from "@/shared/schemas/quizzes";

// Dünne Hüllen um services/quizzes.ts – alle Prüfungen macht der Service.

export async function saveQuizAction(
  lessonId: string,
  input: unknown,
): Promise<FormState> {
  try {
    await saveQuiz(await getPageUser(), lessonId, input);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return { success: "Gespeichert." };
}

export async function deleteQuizAction(lessonId: string): Promise<FormState> {
  try {
    await deleteQuiz(await getPageUser(), lessonId);
  } catch (error) {
    return toFormState(error);
  }
  redirect(`/verwaltung/lektionen/${lessonId}#quiz`);
}

export type SubmitQuizResult =
  { ok: true; result: QuizResult } | { ok: false; message: string };

export async function submitQuizAction(
  quizId: string,
  answers: Record<string, string>,
): Promise<SubmitQuizResult> {
  try {
    const result = await submitQuizAttempt(await getPageUser(), quizId, {
      answers,
    });
    return { ok: true, result };
  } catch (error) {
    return {
      ok: false,
      message: toFormState(error).message ?? "Fehler beim Abgeben.",
    };
  }
}
