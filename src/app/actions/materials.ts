"use server";

import { refresh } from "next/cache";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import {
  completeUpload,
  deleteMaterial,
  renameMaterial,
  reorderMaterials,
  requestUpload,
  type UploadRequest,
} from "@/server/services/materials";
import type { FormState } from "@/shared/form-state";

// Dünne Hüllen um services/materials.ts – alle Prüfungen macht der Service.

export type RequestUploadResult =
  ({ ok: true } & UploadRequest) | { ok: false; message: string };

export async function requestUploadAction(
  lessonId: string,
  file: { filename: string; mimeType: string; size: number },
): Promise<RequestUploadResult> {
  try {
    const upload = await requestUpload(await getPageUser(), {
      lessonId,
      ...file,
    });
    return { ok: true, ...upload };
  } catch (error) {
    return {
      ok: false,
      message: toFormState(error).message ?? "Fehler beim Upload.",
    };
  }
}

export async function completeUploadAction(ticket: string): Promise<FormState> {
  try {
    await completeUpload(await getPageUser(), ticket);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return { success: "Hochgeladen." };
}

export async function renameMaterialAction(
  materialId: string,
  title: string,
): Promise<FormState> {
  try {
    await renameMaterial(await getPageUser(), materialId, title);
  } catch (error) {
    const state = toFormState(error);
    return { message: state.fieldErrors ? "Ungültiger Name." : state.message };
  }
  refresh();
  return {};
}

export async function reorderMaterialsAction(
  lessonId: string,
  orderedIds: string[],
): Promise<FormState> {
  try {
    await reorderMaterials(await getPageUser(), lessonId, orderedIds);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function deleteMaterialAction(
  materialId: string,
): Promise<FormState> {
  try {
    await deleteMaterial(await getPageUser(), materialId);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}
