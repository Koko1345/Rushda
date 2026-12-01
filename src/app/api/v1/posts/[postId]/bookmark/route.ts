import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { setBookmark } from "@/server/services/feed";

type Context = RouteContext<"/api/v1/posts/[postId]/bookmark">;

async function respond(request: Request, context: Context, value: boolean) {
  try {
    const { postId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    await setBookmark(actor, postId, value);
    return Response.json({ value });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PUT /api/v1/posts/:postId/bookmark – merken. */
export async function PUT(request: Request, context: Context) {
  return respond(request, context, true);
}

/** DELETE /api/v1/posts/:postId/bookmark – nicht mehr merken. */
export async function DELETE(request: Request, context: Context) {
  return respond(request, context, false);
}
