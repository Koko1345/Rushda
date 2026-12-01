import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { reportContent } from "@/server/services/reports";

/** POST /api/v1/comments/:commentId/report – Body: { reason, details? } */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/v1/comments/[commentId]/report">,
) {
  try {
    const { commentId } = await params;
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    await reportContent(actor, { kind: "comment", id: commentId }, body);
    return new Response(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
