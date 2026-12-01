import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import {
  createFlashcard,
  listFlashcardsForEditor,
} from "@/server/services/flashcards";

type Context = RouteContext<"/api/v1/lessons/[lessonId]/flashcards">;

/** GET – Lehrer-Karten einer Lektion (nur ADMIN und zugewiesene Lehrer). */
export async function GET(request: Request, context: Context) {
  try {
    const { lessonId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    return Response.json({
      flashcards: await listFlashcardsForEditor(actor, lessonId),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** POST – Body: { front, back, audioText? } */
export async function POST(request: Request, context: Context) {
  try {
    const { lessonId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await createFlashcard(actor, lessonId, body), {
      status: 201,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
