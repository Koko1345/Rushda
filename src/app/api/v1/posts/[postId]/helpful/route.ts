import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { setHelpful } from "@/server/services/feed";

type Context = RouteContext<"/api/v1/posts/[postId]/helpful">;

async function respond(request: Request, context: Context, value: boolean) {
  try {
    const { postId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    await setHelpful(actor, postId, value);
    return Response.json({ value });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PUT /api/v1/posts/:postId/helpful – als „Hilfreich“ markieren. */
export async function PUT(request: Request, context: Context) {
  return respond(request, context, true);
}

/** DELETE /api/v1/posts/:postId/helpful – Markierung entfernen. */
export async function DELETE(request: Request, context: Context) {
  return respond(request, context, false);
}
