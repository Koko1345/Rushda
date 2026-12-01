import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("env", () => {
  beforeEach(() => {
    vi.stubEnv("DATABASE_URL", "postgres://user:pw@localhost:5432/db");
    vi.stubEnv("BETTER_AUTH_SECRET", "x".repeat(32));
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("liest gültige Werte", async () => {
    const { env } = await import("@/server/env");
    expect(env.DATABASE_URL).toBe("postgres://user:pw@localhost:5432/db");
    expect(env.BETTER_AUTH_URL).toBe("http://localhost:3000");
  });

  it("bricht ab, wenn DATABASE_URL keine URL ist", async () => {
    vi.stubEnv("DATABASE_URL", "keine-url");
    await expect(import("@/server/env")).rejects.toThrow();
  });

  it("bricht ab, wenn BETTER_AUTH_SECRET zu kurz ist", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "zu-kurz");
    await expect(import("@/server/env")).rejects.toThrow();
  });
});
