import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getSectionTree } from "@/server/services/catalog";
import { sectionTreeSchema } from "@/shared/schemas/catalog";

/** GET /api/v1/sections/:sectionSlug/tree – Kurse mit Lektionen (Inhaltsbaum). */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/sections/[sectionSlug]/tree">,
) {
  try {
    const { sectionSlug } = await params;
    const actor = await getCurrentUser(request.headers);
    const tree = await getSectionTree(actor, sectionSlug);
    return Response.json(sectionTreeSchema.parse(tree));
  } catch (error) {
    return toErrorResponse(error);
  }
}
