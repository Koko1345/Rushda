import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET } from "@/app/api/v1/me/route";
import { getCurrentUser } from "@/server/auth/permissions";
import { apiErrorSchema } from "@/shared/schemas/api";
import { meResponseSchema } from "@/shared/schemas/me";

// Nur die Anmeldung wird ersetzt – Route, Service und Fehlerbehandlung laufen echt.
vi.mock("@/server/auth/permissions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/auth/permissions")>()),
  getCurrentUser: vi.fn(),
}));
vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/services/comments", () => ({ deleteMediaObjects: vi.fn() }));

const mockedGetCurrentUser = vi.mocked(getCurrentUser);

describe("GET /api/v1/me", () => {
  beforeEach(() => {
    mockedGetCurrentUser.mockReset();
  });

  it("antwortet 401 mit Fehler-JSON, wenn niemand angemeldet ist", async () => {
    mockedGetCurrentUser.mockResolvedValue(null);
    const response = await GET(new Request("http://localhost/api/v1/me"));
    expect(response.status).toBe(401);
    const body = apiErrorSchema.parse(await response.json());
    expect(body.error.code).toBe("UNAUTHENTICATED");
  });

  it("liefert den angemeldeten Nutzer im vereinbarten Format", async () => {
    const user = {
      id: "u1",
      name: "Test",
      email: "test@example.com",
      role: "STUDENT" as const,
    };
    mockedGetCurrentUser.mockResolvedValue(user);
    const response = await GET(new Request("http://localhost/api/v1/me"));
    expect(response.status).toBe(200);
    expect(meResponseSchema.parse(await response.json())).toEqual(user);
  });
});

describe("DELETE /api/v1/me", () => {
  it("verweigert Admins das Selbstlöschen mit 403", async () => {
    mockedGetCurrentUser.mockResolvedValue({
      id: "a1",
      name: "Admin",
      email: "admin@example.com",
      role: "ADMIN",
    });
    const response = await DELETE(
      new Request("http://localhost/api/v1/me", {
        method: "DELETE",
        body: JSON.stringify({ password: "egal-1234" }),
      }),
    );
    expect(response.status).toBe(403);
    const body = apiErrorSchema.parse(await response.json());
    expect(body.error.code).toBe("FORBIDDEN");
  });

  it("antwortet 401 ohne Anmeldung", async () => {
    mockedGetCurrentUser.mockResolvedValue(null);
    const response = await DELETE(
      new Request("http://localhost/api/v1/me", { method: "DELETE" }),
    );
    expect(response.status).toBe(401);
  });
});
