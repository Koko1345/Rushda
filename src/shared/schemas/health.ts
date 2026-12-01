import { z } from "zod";

// Vertrag der Antwort von GET /api/v1/health.
// Liegt in `src/shared/`, damit eine spätere Handy-App dasselbe Schema nutzen kann.
export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  database: z.enum(["up", "down"]),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
