import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getLesson } from "@/server/services/catalog";
import { lessonDetailSchema } from "@/shared/schemas/catalog";

/**
 * GET /api/v1/sections/:sectionSlug/courses/:courseSlug/lessons/:lessonSlug
 * Eine Lektion (Markdown). Ohne Anmeldung bei Nicht-Probelektionen nur der Anfang
 * (`isTeaser: true`).
 */
export async function GET(
  request: Request,
  {
    params,
  }: RouteContext<"/api/v1/sections/[sectionSlug]/courses/[courseSlug]/lessons/[lessonSlug]">,
) {
  try {
    const { sectionSlug, courseSlug, lessonSlug } = await params;
    const actor = await getCurrentUser(request.headers);
    const lesson = await getLesson(actor, sectionSlug, courseSlug, lessonSlug);
    return Response.json(lessonDetailSchema.parse(lesson));
  } catch (error) {
    return toErrorResponse(error);
  }
}
