"use server";

import { refresh } from "next/cache";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import { setLessonCompleted } from "@/server/services/progress";
import type { FormState } from "@/shared/form-state";

// Dünne Hülle um services/progress.ts – alle Prüfungen macht der Service.

export async function setLessonCompletedAction(
  lessonId: string,
  completed: boolean,
): Promise<FormState> {
  try {
    await setLessonCompleted(await getPageUser(), lessonId, completed);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}
