import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { setLessonCompleted } from "@/server/services/progress";

type Context = RouteContext<"/api/v1/lessons/[lessonId]/progress">;

async function respond(request: Request, context: Context, completed: boolean) {
  try {
    const { lessonId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    await setLessonCompleted(actor, lessonId, completed);
    return Response.json({ completed });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PUT /api/v1/lessons/:lessonId/progress – Lektion als abgeschlossen markieren. */
export async function PUT(request: Request, context: Context) {
  return respond(request, context, true);
}

/** DELETE /api/v1/lessons/:lessonId/progress – Häkchen wieder entfernen. */
export async function DELETE(request: Request, context: Context) {
  return respond(request, context, false);
}
