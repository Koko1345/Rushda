"use server";

import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import { saveLessonNote } from "@/server/services/notes";
import type { LessonNote } from "@/shared/schemas/notes";

// Dünne Hülle um services/notes.ts. Kein `refresh()`: Das Speichern passiert
// beim Tippen – die Seite neu aufzubauen würde nur stören.

export type SaveNoteResult =
  { ok: true; note: LessonNote } | { ok: false; message: string };

export async function saveLessonNoteAction(
  lessonId: string,
  body: string,
): Promise<SaveNoteResult> {
  try {
    const note = await saveLessonNote(await getPageUser(), lessonId, { body });
    return { ok: true, note };
  } catch (error) {
    const state = toFormState(error);
    const field = Object.values(state.fieldErrors ?? {})[0]?.[0];
    return {
      ok: false,
      message: field ?? state.message ?? "Speichern fehlgeschlagen.",
    };
  }
}
