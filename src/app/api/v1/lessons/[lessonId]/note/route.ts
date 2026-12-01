import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import {
  deleteLessonNote,
  getLessonNote,
  saveLessonNote,
} from "@/server/services/notes";

type Context = RouteContext<"/api/v1/lessons/[lessonId]/note">;

/** GET /api/v1/lessons/:lessonId/note – die eigene Notiz (oder `null`). */
export async function GET(request: Request, context: Context) {
  try {
    const { lessonId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    return Response.json(await getLessonNote(actor, lessonId));
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PUT /api/v1/lessons/:lessonId/note – Body: { body }. Leerer Text löscht. */
export async function PUT(request: Request, context: Context) {
  try {
    const { lessonId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await saveLessonNote(actor, lessonId, body));
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** DELETE /api/v1/lessons/:lessonId/note */
export async function DELETE(request: Request, context: Context) {
  try {
    const { lessonId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    await deleteLessonNote(actor, lessonId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
