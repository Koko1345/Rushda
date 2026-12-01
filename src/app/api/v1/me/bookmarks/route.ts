import { z } from "zod";
import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { listBookmarks } from "@/server/services/feed";
import { feedPostSchema } from "@/shared/schemas/posts";

/** GET /api/v1/me/bookmarks – gemerkte Beiträge. */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    return Response.json(
      z.array(feedPostSchema).parse(await listBookmarks(actor)),
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
