import { z } from "zod";
import { userRoleSchema } from "./user";

// Antwort von GET /api/v1/me – der aktuell angemeldete Nutzer.
export const meResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  role: userRoleSchema,
});

export type MeResponse = z.infer<typeof meResponseSchema>;
