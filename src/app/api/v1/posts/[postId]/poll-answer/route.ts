import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { answerPoll } from "@/server/services/feed";

/** PUT /api/v1/posts/:postId/poll-answer – Body: { optionId } (einmal je Nutzer). */
export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/v1/posts/[postId]/poll-answer">,
) {
  try {
    const { postId } = await params;
    const actor = await getCurrentUser(request.headers);
    const json = (await request.json().catch(() => null)) as {
      optionId?: unknown;
    } | null;
    await answerPoll(actor, postId, json?.optionId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
