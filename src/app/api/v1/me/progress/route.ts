import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getMyProgress } from "@/server/services/progress";
import { myProgressSchema } from "@/shared/schemas/progress";

/** GET /api/v1/me/progress – eigener Fortschritt je Kurs, zuletzt genutzte zuerst. */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    return Response.json(myProgressSchema.parse(await getMyProgress(actor)));
  } catch (error) {
    return toErrorResponse(error);
  }
}
