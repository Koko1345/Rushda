"use server";

import { refresh } from "next/cache";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import { setDailyGoal } from "@/server/services/activity";
import {
  createFlashcard,
  deleteFlashcard,
  updateFlashcard,
} from "@/server/services/flashcards";
import { reviewCard } from "@/server/services/review";
import type { FormState } from "@/shared/form-state";

// Dünne Hüllen um flashcards.ts, review.ts und activity.ts.

function cardValues(formData: FormData) {
  return {
    front: String(formData.get("front") ?? ""),
    back: String(formData.get("back") ?? ""),
    audioText: String(formData.get("audioText") ?? ""),
  };
}

export async function createFlashcardAction(
  lessonId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = cardValues(formData);
  try {
    await createFlashcard(await getPageUser(), lessonId, values);
  } catch (error) {
    return toFormState(error, values);
  }
  refresh();
  return { success: "Karte angelegt." };
}

export async function updateFlashcardAction(
  cardId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = cardValues(formData);
  try {
    await updateFlashcard(await getPageUser(), cardId, values);
  } catch (error) {
    return toFormState(error, values);
  }
  refresh();
  return { success: "Gespeichert." };
}

export async function deleteFlashcardAction(
  cardId: string,
): Promise<FormState> {
  try {
    await deleteFlashcard(await getPageUser(), cardId);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

/**
 * Eine Karte bewerten. Kein `refresh()`: Die Wiederholung läuft im Browser
 * weiter, ohne die Seite neu aufzubauen.
 */
export async function reviewCardAction(
  cardKey: string,
  rating: string,
): Promise<{ message?: string }> {
  try {
    await reviewCard(await getPageUser(), { cardKey, rating });
    return {};
  } catch (error) {
    return { message: toFormState(error).message };
  }
}

export async function setDailyGoalAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await setDailyGoal(await getPageUser(), {
      dailyGoal: formData.get("dailyGoal"),
    });
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return { success: "Tagesziel gespeichert." };
}
