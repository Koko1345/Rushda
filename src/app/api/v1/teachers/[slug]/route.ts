import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getTeacherChannel } from "@/server/services/teacher-profiles";
import { teacherChannelSchema } from "@/shared/schemas/posts";

/** GET /api/v1/teachers/:slug – Lehrer-Kanal (Beiträge über /api/v1/feed?filter=author:<slug>). */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/teachers/[slug]">,
) {
  try {
    const { slug } = await params;
    const actor = await getCurrentUser(request.headers);
    const channel = await getTeacherChannel(actor, slug);
    return Response.json(teacherChannelSchema.parse(channel));
  } catch (error) {
    return toErrorResponse(error);
  }
}
