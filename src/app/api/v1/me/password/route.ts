import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { changePassword } from "@/server/services/account";

/**
 * POST /api/v1/me/password – Body: { currentPassword, newPassword,
 * newPasswordConfirm }. Meldet alle anderen Sitzungen ab; die Antwort enthält
 * das neue Token dieser Sitzung (für Bearer-Anmeldung, z. B. die App).
 */
export async function POST(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await changePassword(actor, body, request.headers));
  } catch (error) {
    return toErrorResponse(error);
  }
}
