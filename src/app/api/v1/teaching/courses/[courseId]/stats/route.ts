import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getCourseDashboard } from "@/server/services/teaching-stats";

/** GET /api/v1/teaching/courses/:courseId/stats – Auswertung eines Kurses. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/teaching/courses/[courseId]/stats">,
) {
  try {
    const { courseId } = await params;
    const actor = await getCurrentUser(request.headers);
    return Response.json(await getCourseDashboard(actor, courseId));
  } catch (error) {
    return toErrorResponse(error);
  }
}
