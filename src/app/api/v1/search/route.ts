import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { search } from "@/server/services/search";

/** GET /api/v1/search?q=… – Bereiche, Kurse, Lektionen, Beiträge. */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    const q = new URL(request.url).searchParams.get("q") ?? "";
    return Response.json(await search(actor, { q }));
  } catch (error) {
    return toErrorResponse(error);
  }
}
