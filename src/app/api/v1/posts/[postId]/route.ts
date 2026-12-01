import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getPost } from "@/server/services/feed";
import { feedPostSchema } from "@/shared/schemas/posts";

/** GET /api/v1/posts/:postId – ein Beitrag (ohne Anmeldung nur Vorschau). */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/posts/[postId]">,
) {
  try {
    const { postId } = await params;
    const actor = await getCurrentUser(request.headers);
    return Response.json(feedPostSchema.parse(await getPost(actor, postId)));
  } catch (error) {
    return toErrorResponse(error);
  }
}
