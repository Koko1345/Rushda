import { describe, expect, it, vi } from "vitest";
import { SignedUrlCache } from "@/server/storage/url-cache";

describe("SignedUrlCache", () => {
  it("signiert nur einmal, solange noch mindestens die halbe Gültigkeit übrig ist", async () => {
    let now = 0;
    const cache = new SignedUrlCache(() => now);
    let count = 0;
    const sign = vi.fn(async () => `url-${++count}`);

    expect(await cache.get("a", 7200, sign)).toBe("url-1");
    now = 59 * 60 * 1000; // 59 Minuten später
    expect(await cache.get("a", 7200, sign)).toBe("url-1");
    now = 60 * 60 * 1000; // nach 1 Stunde: neu signieren
    expect(await cache.get("a", 7200, sign)).toBe("url-2");
    expect(sign).toHaveBeenCalledTimes(2);
  });

  it("trennt verschiedene Schlüssel", async () => {
    const cache = new SignedUrlCache(() => 0);
    const sign = vi.fn(async () => "x");
    await cache.get("a", 7200, sign);
    await cache.get("b", 7200, sign);
    expect(sign).toHaveBeenCalledTimes(2);
    expect(cache.size).toBe(2);
  });
});
