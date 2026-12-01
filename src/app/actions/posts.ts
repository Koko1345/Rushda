"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { RequestUploadResult } from "@/app/actions/materials";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import { getFeed, setBookmark, setHelpful } from "@/server/services/feed";
import {
  completePostMediaUpload,
  createPost,
  deletePost,
  removePostMedia,
  requestPostMediaUpload,
  setPostHidden,
  setPostPublished,
  updatePost,
} from "@/server/services/posts";
import { setFollow, updateMyBio } from "@/server/services/teacher-profiles";
import type { FormState } from "@/shared/form-state";
import { type FeedPage, feedFilterSchema } from "@/shared/schemas/posts";

// Dünne Hüllen um services/posts.ts, feed.ts und teacher-profiles.ts – alle
// Prüfungen machen die Services.

function postValues(formData: FormData) {
  return {
    sectionId: String(formData.get("sectionId") ?? ""),
    lessonId: String(formData.get("lessonId") ?? ""),
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
  };
}

export async function createPostAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = postValues(formData);
  let id: string;
  try {
    ({ id } = await createPost(await getPageUser(), values));
  } catch (error) {
    return toFormState(error, values);
  }
  redirect(`/verwaltung/beitraege/${id}`);
}

export async function updatePostAction(
  postId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = postValues(formData);
  try {
    await updatePost(await getPageUser(), postId, values);
  } catch (error) {
    return toFormState(error, values);
  }
  refresh();
  return { success: "Gespeichert.", values };
}

export async function setPostPublishedAction(
  postId: string,
  published: boolean,
): Promise<FormState> {
  try {
    await setPostPublished(await getPageUser(), postId, published);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function deletePostAction(postId: string): Promise<FormState> {
  try {
    await deletePost(await getPageUser(), postId);
  } catch (error) {
    return toFormState(error);
  }
  redirect("/verwaltung/beitraege");
}

export async function setPostHiddenAction(
  postId: string,
  hidden: boolean,
  reason = "",
): Promise<FormState> {
  try {
    await setPostHidden(await getPageUser(), postId, { hidden, reason });
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function requestPostMediaUploadAction(
  postId: string,
  file: { mimeType: string; size: number },
): Promise<RequestUploadResult> {
  try {
    const upload = await requestPostMediaUpload(
      await getPageUser(),
      postId,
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

export async function completePostMediaUploadAction(
  ticket: string,
): Promise<FormState> {
  try {
    await completePostMediaUpload(await getPageUser(), ticket);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return { success: "Hochgeladen." };
}

export async function removePostMediaAction(
  postId: string,
): Promise<FormState> {
  try {
    await removePostMedia(await getPageUser(), postId);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

// ── Lesen und Reagieren ──────────────────────────────────────────────────

/** "Mehr laden" im Feed. */
export async function loadMoreFeedAction(
  filter: unknown,
  cursor: string,
): Promise<FeedPage> {
  const parsed = feedFilterSchema.safeParse(filter);
  return getFeed(
    await getPageUser(),
    parsed.success ? parsed.data : { kind: "all" },
    cursor,
  );
}

export async function setHelpfulAction(
  postId: string,
  helpful: boolean,
): Promise<FormState> {
  try {
    await setHelpful(await getPageUser(), postId, helpful);
  } catch (error) {
    return toFormState(error);
  }
  return {};
}

export async function setBookmarkAction(
  postId: string,
  bookmarked: boolean,
): Promise<FormState> {
  try {
    await setBookmark(await getPageUser(), postId, bookmarked);
  } catch (error) {
    return toFormState(error);
  }
  return {};
}

export async function setFollowAction(
  slug: string,
  following: boolean,
): Promise<FormState> {
  try {
    await setFollow(await getPageUser(), slug, following);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function updateMyBioAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const bio = String(formData.get("bio") ?? "");
  try {
    await updateMyBio(await getPageUser(), bio);
  } catch (error) {
    return toFormState(error, { bio });
  }
  refresh();
  return { success: "Gespeichert.", values: { bio } };
}
