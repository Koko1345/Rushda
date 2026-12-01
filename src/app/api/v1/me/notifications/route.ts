import { z } from "zod";
import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import {
  listNotifications,
  markAllNotificationsRead,
} from "@/server/services/notifications";
import { viewerNotificationSchema } from "@/shared/schemas/community";

/** GET /api/v1/me/notifications – die neuesten Benachrichtigungen. */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    return Response.json(
      z.array(viewerNotificationSchema).parse(await listNotifications(actor)),
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}

/** POST /api/v1/me/notifications – alle als gelesen markieren. */
export async function POST(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    await markAllNotificationsRead(actor);
    return new Response(null, { status: 204 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
