"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import {
  createLesson,
  deleteLesson,
  moveLesson,
  reorderLessons,
  setLessonFreePreview,
  setLessonPublished,
  updateLesson,
} from "@/server/services/lessons";
import type { FormState } from "@/shared/form-state";

// Dünne Hüllen um services/lessons.ts – die Rechte prüft der Service.

function lessonValues(formData: FormData) {
  return {
    title: String(formData.get("title") ?? ""),
    slug: String(formData.get("slug") ?? ""),
    summary: String(formData.get("summary") ?? ""),
    goal: String(formData.get("goal") ?? ""),
    content: String(formData.get("content") ?? ""),
  };
}

export async function createLessonAction(
  courseId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = lessonValues(formData);
  let id: string;
  try {
    ({ id } = await createLesson(await getPageUser(), { ...values, courseId }));
  } catch (error) {
    return toFormState(error, values);
  }
  redirect(`/verwaltung/lektionen/${id}`);
}

export async function updateLessonAction(
  lessonId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = lessonValues(formData);
  try {
    await updateLesson(await getPageUser(), lessonId, values);
  } catch (error) {
    return toFormState(error, values);
  }
  refresh();
  return { success: "Gespeichert." };
}

export async function setLessonPublishedAction(
  lessonId: string,
  published: boolean,
): Promise<FormState> {
  try {
    await setLessonPublished(await getPageUser(), lessonId, published);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function setLessonFreePreviewAction(
  lessonId: string,
  freePreview: boolean,
): Promise<FormState> {
  try {
    await setLessonFreePreview(await getPageUser(), lessonId, freePreview);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function moveLessonAction(
  lessonId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = { courseId: String(formData.get("courseId") ?? "") };
  try {
    await moveLesson(await getPageUser(), lessonId, values);
  } catch (error) {
    return toFormState(error, values);
  }
  refresh();
  return {
    success: "Verschoben – die Lektion steht jetzt am Ende des Levels.",
  };
}

export async function reorderLessonsAction(
  courseId: string,
  orderedIds: string[],
): Promise<FormState> {
  try {
    await reorderLessons(await getPageUser(), courseId, orderedIds);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function deleteLessonAction(lessonId: string): Promise<FormState> {
  let courseId: string;
  try {
    ({ courseId } = await deleteLesson(await getPageUser(), lessonId));
  } catch (error) {
    return toFormState(error);
  }
  redirect(`/verwaltung/kurse/${courseId}/lektionen`);
}
