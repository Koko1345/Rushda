import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { getGoalStatus, setDailyGoal } from "@/server/services/activity";

/** GET /api/v1/me/goal – Tagesziel, heutige Schritte, Serie. */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    return Response.json(await getGoalStatus(actor));
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** PUT /api/v1/me/goal – Body: { dailyGoal: 5 | 10 | 20 } */
export async function PUT(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await setDailyGoal(actor, body));
  } catch (error) {
    return toErrorResponse(error);
  }
}
