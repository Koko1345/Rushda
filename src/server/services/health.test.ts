import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { getHealth } from "@/server/services/health";

// Die echte Datenbank wird durch eine Attrappe ersetzt: Der Test soll die Logik
// des Services prüfen und auch ohne laufendes Docker funktionieren.
vi.mock("@/server/db", () => ({
  db: { execute: vi.fn() },
}));

const execute = vi.mocked(db.execute);

describe("getHealth", () => {
  beforeEach(() => {
    execute.mockReset();
  });

  it("meldet ok, wenn die Datenbank antwortet", async () => {
    execute.mockResolvedValue([] as never);
    await expect(getHealth()).resolves.toEqual({
      status: "ok",
      database: "up",
    });
  });

  it("meldet degraded, wenn die Datenbank nicht erreichbar ist", async () => {
    execute.mockRejectedValue(new Error("connection refused"));
    await expect(getHealth()).resolves.toEqual({
      status: "degraded",
      database: "down",
    });
  });
});
