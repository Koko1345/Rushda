import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import { listUsers, setUserRole } from "@/server/services/users";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({
  db: {
    select: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    transaction: vi.fn(),
  },
}));

const select = vi.mocked(db.select);
const update = vi.mocked(db.update);
const remove = vi.mocked(db.delete);
const transaction = vi.mocked(db.transaction);

const makeUser = (
  role: CurrentUser["role"],
  id = `id-${role}`,
): CurrentUser => ({
  id,
  name: role,
  email: `${id}@example.com`,
  role,
});

const admin = makeUser("ADMIN");
const teacher = makeUser("TEACHER");
const student = makeUser("STUDENT");

beforeEach(() => {
  select.mockReset();
  update.mockReset();
  remove.mockReset();
  remove.mockReturnValue(chain([]) as never);
  // Die Transaktion läuft im Test einfach auf derselben Attrappe.
  transaction.mockImplementation(((fn: (tx: typeof db) => unknown) =>
    fn(db)) as never);
});

describe("listUsers", () => {
  it("verlangt eine Anmeldung", async () => {
    await expect(listUsers(null)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it.each([student, teacher])(
    "verweigert $role die Nutzerliste",
    async (user) => {
      await expect(listUsers(user)).rejects.toBeInstanceOf(ForbiddenError);
      expect(select).not.toHaveBeenCalled();
    },
  );

  it("liefert einem ADMIN die Nutzerliste", async () => {
    const rows = [{ id: "u1" }];
    select.mockReturnValue(chain(rows) as never);
    await expect(listUsers(admin)).resolves.toBe(rows);
  });
});

describe("setUserRole", () => {
  it("verlangt eine Anmeldung", async () => {
    await expect(
      setUserRole(null, { userId: "u1", role: "TEACHER" }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it.each([student, teacher])(
    "verweigert $role das Ändern von Rollen",
    async (user) => {
      await expect(
        setUserRole(user, { userId: "u1", role: "TEACHER" }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(update).not.toHaveBeenCalled();
    },
  );

  it("vergibt über die Website niemals die Rolle ADMIN", async () => {
    await expect(
      setUserRole(admin, { userId: "u1", role: "ADMIN" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(update).not.toHaveBeenCalled();
  });

  it("verbietet das Ändern der eigenen Rolle", async () => {
    await expect(
      setUserRole(admin, { userId: admin.id, role: "STUDENT" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(update).not.toHaveBeenCalled();
  });

  it("macht einen Studenten zum Lehrer, ohne Zuweisungen anzufassen", async () => {
    update.mockReturnValue(chain([{ id: "u1", role: "TEACHER" }]) as never);
    await expect(
      setUserRole(admin, { userId: "u1", role: "TEACHER" }),
    ).resolves.toEqual({ id: "u1", role: "TEACHER" });
    expect(remove).not.toHaveBeenCalled();
  });

  it("löscht beim Entziehen der Lehrerrolle die Kurszuweisungen (in der Transaktion)", async () => {
    update.mockReturnValue(chain([{ id: "u1", role: "STUDENT" }]) as never);
    await setUserRole(admin, { userId: "u1", role: "STUDENT" });
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("stuft einen anderen Admin nicht herab", async () => {
    // UPDATE trifft keine Zeile (Bedingung role != ADMIN), Nutzer existiert aber.
    update.mockReturnValue(chain([]) as never);
    select.mockReturnValue(chain([{ id: "other-admin" }]) as never);
    await expect(
      setUserRole(admin, { userId: "other-admin", role: "STUDENT" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("meldet einen unbekannten Nutzer", async () => {
    update.mockReturnValue(chain([]) as never);
    select.mockReturnValue(chain([]) as never);
    await expect(
      setUserRole(admin, { userId: "gibt-es-nicht", role: "TEACHER" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
