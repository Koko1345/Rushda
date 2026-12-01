import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { deleteFlashcard, updateFlashcard } from "@/server/services/flashcards";

type Context = RouteContext<"/api/v1/flashcards/[cardId]">;

/** PATCH /api/v1/flashcards/:cardId – Body: { front, back, audioText? } */
export async function PATCH(request: Request, context: Context) {
  try {
    const { cardId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    await updateFlashcard(actor, cardId, body);
    return new Response(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** DELETE /api/v1/flashcards/:cardId */
export async function DELETE(request: Request, context: Context) {
  try {
    const { cardId } = await context.params;
    const actor = await getCurrentUser(request.headers);
    await deleteFlashcard(actor, cardId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
