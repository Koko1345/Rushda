import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/server/auth";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  ForbiddenError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import {
  accountDeletionInfo,
  changePassword,
  deleteAccount,
} from "@/server/services/account";
import { deleteMediaObjects } from "@/server/services/comments";
import { chain } from "@/test/db-mock";

vi.mock("@/server/auth", () => ({
  auth: { api: { changePassword: vi.fn(), verifyPassword: vi.fn() } },
}));
vi.mock("@/server/db", () => ({
  db: { select: vi.fn(), transaction: vi.fn() },
}));
vi.mock("@/server/services/comments", () => ({
  deleteMediaObjects: vi.fn(),
}));

const mocked = vi.mocked(db);
const api = vi.mocked(auth.api);
const headers = new Headers();
const user = (role: CurrentUser["role"]): CurrentUser => ({
  id: `${role.toLowerCase()}-1`,
  name: role,
  email: `${role.toLowerCase()}@example.com`,
  role,
});
const student = user("STUDENT");
const teacher = user("TEACHER");
const admin = user("ADMIN");

const invalidPassword = () =>
  new APIError("BAD_REQUEST", {
    code: "INVALID_PASSWORD",
    message: "Invalid password",
  });

/** Transaktion, die die Löschbefehle mitschreibt. */
function recordTransaction() {
  const deleted: unknown[] = [];
  mocked.transaction.mockImplementation((async (
    run: (tx: unknown) => Promise<void>,
  ) => {
    await run({
      delete: (table: unknown) => {
        deleted.push(table);
        return chain(undefined);
      },
    });
  }) as never);
  return deleted;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocked.select.mockReset();
  mocked.select.mockReturnValue(chain([]) as never);
  api.changePassword.mockResolvedValue({ token: "neu", user: {} } as never);
  api.verifyPassword.mockResolvedValue({ status: true } as never);
});

describe("changePassword", () => {
  const input = {
    currentPassword: "alt-passwort-1",
    newPassword: "neu-passwort-1",
    newPasswordConfirm: "neu-passwort-1",
  };

  it("ändert das Passwort und meldet andere Sitzungen ab", async () => {
    await expect(changePassword(student, input, headers)).resolves.toEqual({
      token: "neu",
    });
    expect(api.changePassword).toHaveBeenCalledWith({
      body: {
        currentPassword: "alt-passwort-1",
        newPassword: "neu-passwort-1",
        revokeOtherSessions: true,
      },
      headers,
    });
  });

  it("braucht eine Anmeldung", async () => {
    await expect(changePassword(null, input, headers)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    expect(api.changePassword).not.toHaveBeenCalled();
  });

  it("prüft Wiederholung und Länge, bevor Better Auth gefragt wird", async () => {
    for (const bad of [
      { ...input, newPasswordConfirm: "anders-1234" },
      { ...input, newPassword: "kurz", newPasswordConfirm: "kurz" },
      {
        ...input,
        newPassword: input.currentPassword,
        newPasswordConfirm: input.currentPassword,
      },
    ]) {
      await expect(
        changePassword(student, bad, headers),
      ).rejects.toBeInstanceOf(ValidationError);
    }
    expect(api.changePassword).not.toHaveBeenCalled();
  });

  it("meldet ein falsches aktuelles Passwort am richtigen Feld", async () => {
    api.changePassword.mockRejectedValue(invalidPassword());
    const error = await changePassword(student, input, headers).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors).toHaveProperty(
      "currentPassword",
    );
  });
});

describe("deleteAccount", () => {
  it("Admins können sich nicht selbst löschen", async () => {
    await expect(
      deleteAccount(admin, { password: "geheim-1234" }, headers),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(api.verifyPassword).not.toHaveBeenCalled();
    expect(mocked.transaction).not.toHaveBeenCalled();
  });

  it("braucht eine Anmeldung", async () => {
    await expect(
      deleteAccount(null, { password: "x" }, headers),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("löscht nichts bei falschem Passwort", async () => {
    api.verifyPassword.mockRejectedValue(invalidPassword());
    const error = await deleteAccount(
      student,
      { password: "falsch" },
      headers,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors).toHaveProperty("password");
    expect(mocked.transaction).not.toHaveBeenCalled();
    expect(vi.mocked(deleteMediaObjects)).not.toHaveBeenCalled();
  });

  it("verlangt ein Passwort", async () => {
    await expect(
      deleteAccount(student, { password: "" }, headers),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(api.verifyPassword).not.toHaveBeenCalled();
  });

  it("löscht ein Studentenkonto", async () => {
    const deleted = recordTransaction();
    mocked.select
      .mockReturnValueOnce(chain([]) as never)
      .mockReturnValueOnce(chain([{ key: null }]) as never);
    await expect(
      deleteAccount(student, { password: "geheim-1234" }, headers),
    ).resolves.toEqual({ deletedPosts: 0 });
    expect(deleted).toHaveLength(2);
  });

  it("Lehrer: Beiträge und alle Medien (auch unter den Beiträgen) werden gelöscht", async () => {
    recordTransaction();
    mocked.select
      .mockReturnValueOnce(
        chain([
          { id: "p1", key: "posts/a.mp4" },
          { id: "p2", key: null },
        ]) as never,
      )
      .mockReturnValueOnce(chain([{ key: "posts/antwort.mp4" }]) as never);
    await expect(
      deleteAccount(teacher, { password: "geheim-1234" }, headers),
    ).resolves.toEqual({ deletedPosts: 2 });
    expect(vi.mocked(deleteMediaObjects)).toHaveBeenCalledWith([
      "posts/a.mp4",
      null,
      "posts/antwort.mp4",
    ]);
  });

  it("löscht Dateien erst nach der Datenbank", async () => {
    const order: string[] = [];
    mocked.transaction.mockImplementation((async () => {
      order.push("db");
    }) as never);
    vi.mocked(deleteMediaObjects).mockImplementation(async () => {
      order.push("speicher");
    });
    await deleteAccount(student, { password: "geheim-1234" }, headers);
    expect(order).toEqual(["db", "speicher"]);
  });
});

describe("accountDeletionInfo", () => {
  it("zählt die Beiträge und sperrt Admins", async () => {
    mocked.select.mockReturnValue(chain([{ value: 3 }]) as never);
    await expect(accountDeletionInfo(teacher)).resolves.toEqual({
      canDelete: true,
      postCount: 3,
    });
    await expect(accountDeletionInfo(admin)).resolves.toMatchObject({
      canDelete: false,
    });
  });
});
