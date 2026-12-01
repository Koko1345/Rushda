import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getSection } from "@/server/services/catalog";
import { sectionDetailSchema } from "@/shared/schemas/catalog";

/** GET /api/v1/sections/:sectionSlug – ein Bereich mit seinen Kursen. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/sections/[sectionSlug]">,
) {
  try {
    const { sectionSlug } = await params;
    const actor = await getCurrentUser(request.headers);
    const section = await getSection(actor, sectionSlug);
    return Response.json(sectionDetailSchema.parse(section));
  } catch (error) {
    return toErrorResponse(error);
  }
}
