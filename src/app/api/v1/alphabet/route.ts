import { toErrorResponse } from "@/server/http";
import { getAlphabet } from "@/server/services/alphabet";
import { alphabetSchema } from "@/shared/schemas/alphabet";

/**
 * GET /api/v1/alphabet – alle 28 Buchstaben mit Formen, Grundsilben und
 * Aussprache-URLs (öffentlich, ohne Anmeldung).
 */
export async function GET() {
  try {
    return Response.json(alphabetSchema.parse(await getAlphabet()));
  } catch (error) {
    return toErrorResponse(error);
  }
}
