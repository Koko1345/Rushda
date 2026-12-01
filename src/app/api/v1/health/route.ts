import { getHealth } from "@/server/services/health";
import { healthResponseSchema } from "@/shared/schemas/health";

// Bei jedem Aufruf neu prüfen, nie beim Build vorab berechnen.
export const dynamic = "force-dynamic";

export async function GET() {
  const health = healthResponseSchema.parse(await getHealth());
  return Response.json(health, { status: health.status === "ok" ? 200 : 503 });
}
