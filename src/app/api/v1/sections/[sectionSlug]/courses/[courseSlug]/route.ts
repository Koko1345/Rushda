import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getCourse } from "@/server/services/catalog";
import { courseDetailSchema } from "@/shared/schemas/catalog";

/** GET /api/v1/sections/:sectionSlug/courses/:courseSlug – Kurs mit Lektionsliste. */
export async function GET(
  request: Request,
  {
    params,
  }: RouteContext<"/api/v1/sections/[sectionSlug]/courses/[courseSlug]">,
) {
  try {
    const { sectionSlug, courseSlug } = await params;
    const actor = await getCurrentUser(request.headers);
    const course = await getCourse(actor, sectionSlug, courseSlug);
    return Response.json(courseDetailSchema.parse(course));
  } catch (error) {
    return toErrorResponse(error);
  }
}
