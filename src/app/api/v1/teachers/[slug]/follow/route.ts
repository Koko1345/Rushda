import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { setFollow } from "@/server/services/teacher-profiles";

type Context = RouteContext<"/api/v1/teachers/[slug]/follow">;

async function respond(request: Request, context: Context, value: boolean) {
  try {
    const { slug } = await context.params;
    const actor = await getCurrentUser(request.headers);
    await setFollow(actor, slug, value);
    return Response.json({ value });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PUT /api/v1/teachers/:slug/follow – dem Kanal folgen. */
export async function PUT(request: Request, context: Context) {
  return respond(request, context, true);
}

/** DELETE /api/v1/teachers/:slug/follow – nicht mehr folgen. */
export async function DELETE(request: Request, context: Context) {
  return respond(request, context, false);
}
