import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { listLessonMoveTargets, moveLesson } from "@/server/services/lessons";

type Context = RouteContext<"/api/v1/lessons/[lessonId]/move">;

/** GET /api/v1/lessons/:lessonId/move – Level, in die verschoben werden darf. */
export async function GET(request: Request, context: Context) {
  try {
    const { lessonId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    return Response.json(await listLessonMoveTargets(actor, lessonId));
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * POST /api/v1/lessons/:lessonId/move – Body: { courseId }. Verschiebt die
 * Lektion ans Ende eines anderen Levels desselben Bereichs.
 */
export async function POST(request: Request, context: Context) {
  try {
    const { lessonId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await moveLesson(actor, lessonId, body));
  } catch (error) {
    return toErrorResponse(error);
  }
}
