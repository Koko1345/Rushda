import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { deleteAccount } from "@/server/services/account";
import { getProfile } from "@/server/services/users";

export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    return Response.json(await getProfile(actor));
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** DELETE /api/v1/me – Body: { password }. Löscht das eigene Konto (nicht für Admins). */
export async function DELETE(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    const body: unknown = await request.json().catch(() => null);
    return Response.json(await deleteAccount(actor, body, request.headers));
  } catch (error) {
    return toErrorResponse(error);
  }
}
