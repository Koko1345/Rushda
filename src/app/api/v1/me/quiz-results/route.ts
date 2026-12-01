import { z } from "zod";
import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { listMyQuizResults } from "@/server/services/quizzes";
import { myQuizResultSchema } from "@/shared/schemas/quizzes";

/** GET /api/v1/me/quiz-results – eigene Quiz-Ergebnisse (bestes, letztes). */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    const results = await listMyQuizResults(actor);
    return Response.json(z.array(myQuizResultSchema).parse(results));
  } catch (error) {
    return toErrorResponse(error);
  }
}
