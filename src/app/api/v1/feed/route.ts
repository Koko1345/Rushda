import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getFeed } from "@/server/services/feed";
import { type FeedFilter, feedPageSchema } from "@/shared/schemas/posts";

/**
 * GET /api/v1/feed?filter=all|following|section:<slug>|author:<slug>&cursor=…
 * Beiträge, neueste zuerst. Ohne Anmeldung nur eine kurze Vorschau.
 */
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const actor = await getCurrentUser(request.headers);
    const page = await getFeed(
      actor,
      parseFilter(params.get("filter")),
      params.get("cursor"),
    );
    return Response.json(feedPageSchema.parse(page));
  } catch (error) {
    return toErrorResponse(error);
  }
}

function parseFilter(value: string | null): FeedFilter {
  if (value === "following") return { kind: "following" };
  const [kind, slug] = (value ?? "").split(":");
  if ((kind === "section" || kind === "author") && slug) {
    return { kind, slug };
  }
  return { kind: "all" };
}
