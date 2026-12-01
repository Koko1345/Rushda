import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { createComment, listComments } from "@/server/services/comments";
import { commentThreadSchema } from "@/shared/schemas/community";

type Context = RouteContext<"/api/v1/posts/[postId]/comments">;

/** GET /api/v1/posts/:postId/comments – Fragen und Kommentare (angemeldet). */
export async function GET(request: Request, { params }: Context) {
  try {
    const { postId } = await params;
    const actor = await getCurrentUser(request.headers);
    return Response.json(
      commentThreadSchema.parse(await listComments(actor, postId)),
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** POST /api/v1/posts/:postId/comments – Body: { body, parentId? } */
export async function POST(request: Request, { params }: Context) {
  try {
    const { postId } = await params;
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await createComment(actor, postId, body), {
      status: 201,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
