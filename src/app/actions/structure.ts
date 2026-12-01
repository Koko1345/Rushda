"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getPageUser } from "@/server/auth/page";
import { toFormState } from "@/server/forms";
import {
  createCourse,
  createSection,
  deleteCourse,
  deleteSection,
  reorderCourses,
  reorderSections,
  setCoursePublished,
  updateCourse,
  updateSection,
} from "@/server/services/structure";
import type { FormState } from "@/shared/form-state";

// Dünne Hüllen um services/structure.ts. Die Rechte prüft der Service.
// Hinweis: Mit `.bind(null, id)` gebundene Argumente kommen vom Browser zurück und
// könnten verändert werden – deshalb prüft der Service jede ID selbst.

function text(formData: FormData, ...names: string[]) {
  return Object.fromEntries(
    names.map((name) => [name, String(formData.get(name) ?? "")]),
  );
}

const sectionFields = ["title", "titleAr", "slug", "description", "parentId"];
const courseFields = ["sectionId", "title", "slug", "description"];

// ── Bereiche ─────────────────────────────────────────────────────────────

export async function createSectionAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = text(formData, ...sectionFields);
  let id: string;
  try {
    ({ id } = await createSection(await getPageUser(), values));
  } catch (error) {
    return toFormState(error, values);
  }
  redirect(`/verwaltung/bereiche/${id}`);
}

export async function updateSectionAction(
  sectionId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = text(formData, ...sectionFields);
  try {
    await updateSection(await getPageUser(), sectionId, values);
  } catch (error) {
    return toFormState(error, values);
  }
  refresh();
  return { success: "Gespeichert." };
}

export async function deleteSectionAction(
  sectionId: string,
): Promise<FormState> {
  try {
    await deleteSection(await getPageUser(), sectionId);
  } catch (error) {
    return toFormState(error);
  }
  redirect("/verwaltung");
}

export async function reorderSectionsAction(
  orderedIds: string[],
): Promise<FormState> {
  try {
    await reorderSections(await getPageUser(), orderedIds);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

// ── Kurse ────────────────────────────────────────────────────────────────

export async function createCourseAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = text(formData, ...courseFields);
  let id: string;
  try {
    ({ id } = await createCourse(await getPageUser(), values));
  } catch (error) {
    return toFormState(error, values);
  }
  redirect(`/verwaltung/kurse/${id}`);
}

export async function updateCourseAction(
  courseId: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = text(formData, ...courseFields);
  try {
    await updateCourse(await getPageUser(), courseId, values);
  } catch (error) {
    return toFormState(error, values);
  }
  refresh();
  return { success: "Gespeichert." };
}

export async function setCoursePublishedAction(
  courseId: string,
  published: boolean,
): Promise<FormState> {
  try {
    await setCoursePublished(await getPageUser(), courseId, published);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}

export async function deleteCourseAction(courseId: string): Promise<FormState> {
  let sectionId: string;
  try {
    ({ sectionId } = await deleteCourse(await getPageUser(), courseId));
  } catch (error) {
    return toFormState(error);
  }
  redirect(`/verwaltung/bereiche/${sectionId}`);
}

export async function reorderCoursesAction(
  sectionId: string,
  orderedIds: string[],
): Promise<FormState> {
  try {
    await reorderCourses(await getPageUser(), sectionId, orderedIds);
  } catch (error) {
    return toFormState(error);
  }
  refresh();
  return {};
}
