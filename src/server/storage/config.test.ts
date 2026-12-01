import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const base = {
  S3_ENDPOINT: "http://localhost:3900",
  S3_REGION: "garage",
  S3_BUCKET: "dar-al-ilm",
  S3_ACCESS_KEY_ID: "GKtest",
  S3_SECRET_ACCESS_KEY: "geheim",
};

async function loadConfig(extra: Record<string, string> = {}) {
  for (const [key, value] of Object.entries({ ...base, ...extra })) {
    vi.stubEnv(key, value);
  }
  // Neu laden, weil die Konfiguration zwischengespeichert wird.
  vi.resetModules();
  const { storageConfig } = await import("@/server/storage/config");
  return storageConfig();
}

describe("storageConfig", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("liest die Grundwerte und setzt Standards", async () => {
    const config = await loadConfig();
    expect(config.S3_BUCKET).toBe("dar-al-ilm");
    expect(config.S3_KEY_PREFIX).toBe("");
    expect(config.S3_CORS_ORIGINS).toEqual([]);
  });

  it("behandelt eine leere S3_PUBLIC_ENDPOINT-Zeile wie 'nicht gesetzt'", async () => {
    const config = await loadConfig({ S3_PUBLIC_ENDPOINT: "" });
    expect(config.S3_PUBLIC_ENDPOINT).toBeUndefined();
  });

  it("zerlegt die CORS-Adressen", async () => {
    const config = await loadConfig({
      S3_CORS_ORIGINS: " http://localhost:3000 , http://localhost:3100,",
    });
    expect(config.S3_CORS_ORIGINS).toEqual([
      "http://localhost:3000",
      "http://localhost:3100",
    ]);
  });

  it("lehnt ungültige CORS-Adressen ab", async () => {
    await expect(
      loadConfig({ S3_CORS_ORIGINS: "keine-url" }),
    ).rejects.toThrow();
  });

  it.each(["e2e", "/e2e/", "../", "e2e/x/"])(
    "lehnt das unsichere Präfix %j ab",
    async (prefix) => {
      await expect(loadConfig({ S3_KEY_PREFIX: prefix })).rejects.toThrow();
    },
  );

  it("akzeptiert das E2E-Präfix", async () => {
    expect((await loadConfig({ S3_KEY_PREFIX: "e2e/" })).S3_KEY_PREFIX).toBe(
      "e2e/",
    );
  });
});
