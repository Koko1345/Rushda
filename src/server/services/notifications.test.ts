import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { UnauthenticatedError } from "@/server/errors";
import {
  markAllNotificationsRead,
  notificationRetentionDays,
  notify,
} from "@/server/services/notifications";
import { chain } from "@/test/db-mock";

vi.mock("@/server/env", () => ({
  env: { BETTER_AUTH_SECRET: "x".repeat(40) },
}));
vi.mock("@/server/db", () => ({
  db: { insert: vi.fn(), update: vi.fn(), delete: vi.fn(), select: vi.fn() },
}));

const mocked = vi.mocked(db);
const student: CurrentUser = {
  id: "studentin",
  name: "Studentin",
  email: "s@example.com",
  role: "STUDENT",
};

/** Die WHERE-Bedingung einer Abfrage-Attrappe als SQL mit Parametern. */
function whereOf(link: ReturnType<typeof chain>) {
  const where = vi.mocked(link.where as (condition: SQL) => unknown);
  const condition = where.mock.calls[0]![0];
  return new PgDialect().sqlToQuery(condition);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("notify", () => {
  it("benachrichtigt nie den Auslöser selbst und nichts doppelt", async () => {
    const insert = chain(undefined);
    mocked.insert.mockReturnValue(insert as never);
    const item = {
      userId: "lehrerin",
      type: "COMMENT_ON_MY_POST" as const,
      actorId: "studentin",
      postId: "p1",
    };
    await notify([item, item, { ...item, userId: "studentin" }]);
    expect(
      vi.mocked(insert.values as (v: unknown) => unknown),
    ).toHaveBeenCalledWith([item]);
  });

  it("schreibt nichts, wenn niemand übrig bleibt", async () => {
    await notify([
      {
        userId: "a",
        type: "COMMENT_ON_MY_POST",
        actorId: "a",
        postId: "p1",
      },
    ]);
    expect(mocked.insert).not.toHaveBeenCalled();
  });
});

describe("markAllNotificationsRead", () => {
  it("braucht eine Anmeldung", async () => {
    await expect(markAllNotificationsRead(null)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it(`räumt nur eigene, gelesene und über ${notificationRetentionDays} Tage alte auf`, async () => {
    const update = chain(undefined);
    const remove = chain(undefined);
    mocked.update.mockReturnValue(update as never);
    mocked.delete.mockReturnValue(remove as never);
    const now = new Date("2026-10-09T12:00:00Z");

    await markAllNotificationsRead(student, now);

    const { sql, params } = whereOf(remove);
    expect(sql).toContain(`"userId" = $1`);
    expect(sql).toContain(`"readAt" is not null`);
    expect(sql).toContain(`"readAt" < $2`);
    expect(params[0]).toBe(student.id);
    const cutoff = new Date(params[1] as string);
    expect(now.getTime() - cutoff.getTime()).toBe(
      notificationRetentionDays * 24 * 60 * 60_000,
    );
  });
});
