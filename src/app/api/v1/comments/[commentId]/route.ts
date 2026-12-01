import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { deleteComment, updateComment } from "@/server/services/comments";

type Context = RouteContext<"/api/v1/comments/[commentId]">;

/** PATCH /api/v1/comments/:commentId – Body: { body } (nur 5 Minuten lang). */
export async function PATCH(request: Request, { params }: Context) {
  try {
    const { commentId } = await params;
    const actor = await getCurrentUser(request.headers);
    const json = (await request.json().catch(() => null)) as {
      body?: unknown;
    } | null;
    await updateComment(actor, commentId, json?.body);
    return new Response(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** DELETE /api/v1/comments/:commentId */
export async function DELETE(request: Request, { params }: Context) {
  try {
    const { commentId } = await params;
    const actor = await getCurrentUser(request.headers);
    await deleteComment(actor, commentId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
