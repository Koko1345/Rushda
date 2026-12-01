import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { listTeacherQuestions } from "@/server/services/questions";

/** GET /api/v1/teaching/questions?filter=open|all – Fragen unter eigenen Beiträgen. */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    const filter = new URL(request.url).searchParams.get("filter") ?? "open";
    return Response.json({
      questions: await listTeacherQuestions(actor, filter),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
