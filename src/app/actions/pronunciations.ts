"use server";

import { refresh } from "next/cache";
import type { RequestUploadResult } from "@/app/actions/materials";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import {
  completePronunciationUpload,
  deletePronunciation,
  requestPronunciationUpload,
} from "@/server/services/pronunciations";
import type { FormState } from "@/shared/form-state";

// Dünne Hüllen um services/pronunciations.ts – alle Prüfungen macht der Service.

export async function requestPronunciationUploadAction(
  text: string,
  file: { mimeType: string; size: number },
): Promise<RequestUploadResult> {
  try {
    const upload = await requestPronunciationUpload(await getPageUser(), {
      text,
      ...file,
    });
    return { ok: true, ...upload };
  } catch (error) {
    const state = toFormState(error);
    const fieldMessage = Object.values(state.fieldErrors ?? {})[0]?.[0];
    return {
      ok: false,
      message: fieldMessage ?? state.message ?? "Fehler beim Upload.",
    };
  }
}

export async function completePronunciationUploadAction(
  ticket: string,
): Promise<FormState> {
  let replaced: boolean;
  try {
    ({ replaced } = await completePronunciationUpload(
      await getPageUser(),
      ticket,
    ));
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return { success: replaced ? "Aufnahme ersetzt." : "Aufnahme gespeichert." };
}

export async function deletePronunciationAction(
  id: string,
): Promise<FormState> {
  try {
    await deletePronunciation(await getPageUser(), id);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}
