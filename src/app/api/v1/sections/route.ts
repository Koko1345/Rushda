import { z } from "zod";
import { getCurrentUser } from "@/server/auth/permissions";
import { toErrorResponse } from "@/server/http";
import { listSections } from "@/server/services/catalog";
import { sectionSummarySchema } from "@/shared/schemas/catalog";

/**
 * GET /api/v1/sections – alle sichtbaren Bereiche. Mit `?topLevel=1` (Startseite)
 * nur die obersten – auch ohne sichtbaren Kurs (`courseCount: 0` und keine
 * `subsectionTitles` = „Bald verfügbar“).
 */
export async function GET(request: Request) {
  try {
    const actor = await getCurrentUser(request.headers);
    const topLevel = new URL(request.url).searchParams.get("topLevel") === "1";
    const sections = await listSections(actor, { topLevel });
    return Response.json(z.array(sectionSummarySchema).parse(sections));
  } catch (error) {
    return toErrorResponse(error);
  }
}
