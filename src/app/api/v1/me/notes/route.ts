import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { listMyNotes } from "@/server/services/notes";

/** GET /api/v1/me/notes – alle eigenen Notizen, zuletzt bearbeitete zuerst. */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    return Response.json({ notes: await listMyNotes(actor) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
