"use server";

import { refresh } from "next/cache";
import type { RequestUploadResult } from "@/app/actions/materials";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import {
  completeCommentMediaUpload,
  createComment,
  deleteComment,
  requestCommentMediaUpload,
  setTeacherAnswer,
  updateComment,
} from "@/server/services/comments";
import { answerPoll, getPost } from "@/server/services/feed";
import { markAllNotificationsRead } from "@/server/services/notifications";
import { setPostPoll } from "@/server/services/posts";
import { decideReport, reportContent } from "@/server/services/reports";
import type { FormState } from "@/shared/form-state";
import type { ViewerPoll } from "@/shared/schemas/community";

// Dünne Hüllen um comments.ts, reports.ts, notifications.ts und die Frage der
// Woche – alle Prüfungen machen die Services.

type Result = FormState;

async function run(
  task: () => Promise<unknown>,
  success?: string,
): Promise<Result> {
  try {
    await task();
  } catch (error) {
    const state = toFormState(error);
    const field = Object.values(state.fieldErrors ?? {})[0]?.[0];
    return { message: field ?? state.message };
  }
  refresh();
  return success ? { success } : {};
}

export type CreateCommentResult =
  { ok: true; id: string } | { ok: false; message: string };

export async function createCommentAction(
  postId: string,
  body: string,
  parentId: string | null,
): Promise<CreateCommentResult> {
  try {
    const { id } = await createComment(await getPageUser(), postId, {
      body,
      parentId,
    });
    refresh();
    return { ok: true, id };
  } catch (error) {
    const state = toFormState(error);
    const field = Object.values(state.fieldErrors ?? {})[0]?.[0];
    return { ok: false, message: field ?? state.message ?? "Fehler." };
  }
}

export async function updateCommentAction(commentId: string, body: string) {
  return run(async () => updateComment(await getPageUser(), commentId, body));
}

export async function deleteCommentAction(commentId: string) {
  return run(async () => deleteComment(await getPageUser(), commentId));
}

export async function setTeacherAnswerAction(
  commentId: string,
  value: boolean,
) {
  return run(async () =>
    setTeacherAnswer(await getPageUser(), commentId, value),
  );
}

export async function requestCommentMediaUploadAction(
  commentId: string,
  file: { mimeType: string; size: number },
): Promise<RequestUploadResult> {
  try {
    const upload = await requestCommentMediaUpload(
      await getPageUser(),
      commentId,
      file,
    );
    return { ok: true, ...upload };
  } catch (error) {
    return {
      ok: false,
      message: toFormState(error).message ?? "Fehler beim Upload.",
    };
  }
}

export async function completeCommentMediaUploadAction(ticket: string) {
  return run(async () =>
    completeCommentMediaUpload(await getPageUser(), ticket),
  );
}

export async function reportAction(
  kind: "post" | "comment",
  id: string,
  reason: string,
  details: string,
) {
  try {
    await reportContent(await getPageUser(), { kind, id }, { reason, details });
  } catch (error) {
    const state = toFormState(error);
    const field = Object.values(state.fieldErrors ?? {})[0]?.[0];
    return { message: field ?? state.message };
  }
  return { success: "Danke für deine Meldung – wir sehen sie uns an." };
}

export async function decideReportAction(
  kind: "post" | "comment",
  id: string,
  action: "hide" | "dismiss",
  reason: string,
) {
  return run(async () =>
    decideReport(await getPageUser(), { kind, id }, { action, reason }),
  );
}

/** Antwortet und gibt die Frage mit Ergebnissen zurück (für die Anzeige im Feed). */
export async function answerPollAction(
  postId: string,
  optionId: string,
): Promise<{ message?: string; poll?: ViewerPoll | null }> {
  try {
    const user = await getPageUser();
    await answerPoll(user, postId, optionId);
    return { poll: (await getPost(user, postId)).poll };
  } catch (error) {
    return { message: toFormState(error).message };
  }
}

export async function setPostPollAction(postId: string, poll: unknown) {
  return run(
    async () => setPostPoll(await getPageUser(), postId, poll),
    "Gespeichert.",
  );
}

/** Ohne `refresh()`: Die Seite soll die neuen Einträge weiter hervorheben. */
export async function markNotificationsReadAction(): Promise<Result> {
  try {
    await markAllNotificationsRead(await getPageUser());
    return {};
  } catch (error) {
    return { message: toFormState(error).message };
  }
}
