import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { submitQuizAttempt } from "@/server/services/quizzes";
import { quizResultSchema } from "@/shared/schemas/quizzes";

/**
 * POST /api/v1/quizzes/:quizId/attempts – Quiz abgeben.
 * Body: { "answers": { "<Fragen-ID>": "<Antwort-ID>", … } }
 * Antwort: Auswertung mit Lösungen und Erklärungen (Status 201).
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/v1/quizzes/[quizId]/attempts">,
) {
  try {
    const { quizId } = await params;
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    const result = await submitQuizAttempt(actor, quizId, body);
    return Response.json(quizResultSchema.parse(result), { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
