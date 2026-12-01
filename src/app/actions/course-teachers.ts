"use server";

import { refresh } from "next/cache";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import {
  assignTeacher,
  unassignTeacher,
} from "@/server/services/course-teachers";
import type { FormState } from "@/shared/form-state";

export async function assignTeacherAction(
  courseId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await assignTeacher(await getPageUser(), courseId, {
      userId: formData.get("userId"),
    });
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return { success: "Lehrer zugewiesen." };
}

export async function unassignTeacherAction(
  courseId: string,
  userId: string,
): Promise<FormState> {
  try {
    await unassignTeacher(await getPageUser(), courseId, { userId });
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}
