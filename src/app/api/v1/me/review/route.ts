import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getReviewSession, reviewCard } from "@/server/services/review";

/** GET /api/v1/me/review – die heutige Wiederholung (fällige + neue Karten). */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    return Response.json(await getReviewSession(actor));
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** POST /api/v1/me/review – Body: { cardKey, rating: "again" | "hard" | "good" } */
export async function POST(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await reviewCard(actor, body));
  } catch (error) {
    return toErrorResponse(error);
  }
}
