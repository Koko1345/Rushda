import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/server/auth";
import {
  type CurrentUser,
  getCurrentUser,
  hasRole,
  requireRole,
  requireUser,
} from "@/server/auth/permissions";
import { ForbiddenError, UnauthenticatedError } from "@/server/errors";

// Better Auth (und damit die Datenbank) wird durch eine Attrappe ersetzt.
vi.mock("@/server/auth", () => ({
  auth: { api: { getSession: vi.fn() } },
}));

const getSession = vi.mocked(auth.api.getSession);

const makeUser = (role: CurrentUser["role"]): CurrentUser => ({
  id: `id-${role}`,
  name: role,
  email: `${role.toLowerCase()}@example.com`,
  role,
});

const admin = makeUser("ADMIN");
const teacher = makeUser("TEACHER");
const student = makeUser("STUDENT");

describe("getCurrentUser", () => {
  beforeEach(() => {
    getSession.mockReset();
  });

  it("gibt null zurück, wenn niemand angemeldet ist", async () => {
    getSession.mockResolvedValue(null as never);
    await expect(getCurrentUser(new Headers())).resolves.toBeNull();
  });

  it("gibt nur die nötigen Felder des Nutzers zurück", async () => {
    getSession.mockResolvedValue({
      user: { ...student, emailVerified: false, image: null },
      session: { id: "s1" },
    } as never);
    await expect(getCurrentUser(new Headers())).resolves.toEqual(student);
  });

  it("reicht die Header unverändert an Better Auth weiter (Cookie oder Bearer)", async () => {
    getSession.mockResolvedValue(null as never);
    const headers = new Headers({ authorization: "Bearer abc" });
    await getCurrentUser(headers);
    expect(getSession).toHaveBeenCalledWith({ headers });
  });

  it("wirft bei einer unbekannten Rolle aus der Datenbank", async () => {
    getSession.mockResolvedValue({
      user: { ...student, role: "SUPERUSER" },
      session: { id: "s1" },
    } as never);
    await expect(getCurrentUser(new Headers())).rejects.toThrow();
  });
});

describe("requireUser", () => {
  it("wirft UnauthenticatedError ohne Anmeldung", () => {
    expect(() => requireUser(null)).toThrow(UnauthenticatedError);
  });

  it("gibt den angemeldeten Nutzer zurück", () => {
    expect(requireUser(student)).toBe(student);
  });
});

describe("requireRole", () => {
  it("wirft UnauthenticatedError ohne Anmeldung", () => {
    expect(() => requireRole(null, ["ADMIN"])).toThrow(UnauthenticatedError);
  });

  it.each([student, teacher])(
    "verweigert $role den Zugriff auf Admin-Funktionen",
    (user) => {
      expect(() => requireRole(user, ["ADMIN"])).toThrow(ForbiddenError);
    },
  );

  it("erlaubt einem ADMIN den Zugriff auf Admin-Funktionen", () => {
    expect(requireRole(admin, ["ADMIN"])).toBe(admin);
  });

  it("verweigert einem STUDENT den Zugriff auf Lehrer-Funktionen", () => {
    expect(() => requireRole(student, ["ADMIN", "TEACHER"])).toThrow(
      ForbiddenError,
    );
  });

  it("erlaubt TEACHER und ADMIN den Zugriff auf Lehrer-Funktionen", () => {
    expect(requireRole(teacher, ["ADMIN", "TEACHER"])).toBe(teacher);
    expect(requireRole(admin, ["ADMIN", "TEACHER"])).toBe(admin);
  });
});

describe("hasRole", () => {
  it("prüft ohne zu werfen", () => {
    expect(hasRole(null, ["STUDENT"])).toBe(false);
    expect(hasRole(student, ["STUDENT"])).toBe(true);
    expect(hasRole(student, ["ADMIN"])).toBe(false);
  });
});
