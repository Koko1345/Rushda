"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import {
  createExercise,
  deleteExercise,
  reorderExercises,
  updateExercise,
} from "@/server/services/exercises";
import type { FormState } from "@/shared/form-state";

// Dünne Hüllen um services/exercises.ts – alle Prüfungen macht der Service.
// Die Eingaben kommen als Objekt (nicht als FormData), weil Übungen Listen
// enthalten (Silben, Wörter) – Server Actions dürfen einfache Objekte empfangen.

export async function createExerciseAction(
  lessonId: string,
  input: unknown,
): Promise<FormState> {
  try {
    await createExercise(await getPageUser(), lessonId, input);
  } catch (error) {
    return toFormState(error);
  }
  redirect(`/verwaltung/lektionen/${lessonId}#uebungen`);
}

export async function updateExerciseAction(
  exerciseId: string,
  input: unknown,
): Promise<FormState> {
  try {
    await updateExercise(await getPageUser(), exerciseId, input);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return { success: "Gespeichert." };
}

export async function reorderExercisesAction(
  lessonId: string,
  orderedIds: string[],
): Promise<FormState> {
  try {
    await reorderExercises(await getPageUser(), lessonId, orderedIds);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function deleteExerciseAction(
  exerciseId: string,
): Promise<FormState> {
  let lessonId: string;
  try {
    ({ lessonId } = await deleteExercise(await getPageUser(), exerciseId));
  } catch (error) {
    return toFormState(error);
  }
  redirect(`/verwaltung/lektionen/${lessonId}#uebungen`);
}
