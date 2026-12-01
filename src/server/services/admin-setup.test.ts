import { describe, expect, it, vi } from "vitest";
import { createAdminInputSchema } from "@/server/services/admin-setup";

// Für die Prüfregeln brauchen wir weder Better Auth noch die Datenbank.
vi.mock("@/server/auth", () => ({ auth: {} }));
vi.mock("@/server/db", () => ({ db: {} }));

const valid = {
  name: "Admin",
  email: "Admin@Example.com ",
  password: "ein-langes-passwort",
};

describe("createAdminInputSchema", () => {
  it("akzeptiert gültige Eingaben und normalisiert die E-Mail", () => {
    expect(createAdminInputSchema.parse(valid)).toEqual({
      ...valid,
      email: "admin@example.com",
    });
  });

  it("lehnt Passwörter unter 12 Zeichen ab", () => {
    const result = createAdminInputSchema.safeParse({
      ...valid,
      password: "kurz-1234",
    });
    expect(result.success).toBe(false);
  });

  it("lehnt ungültige E-Mail-Adressen ab", () => {
    const result = createAdminInputSchema.safeParse({
      ...valid,
      email: "keine-email",
    });
    expect(result.success).toBe(false);
  });

  it("lehnt einen leeren Namen ab", () => {
    const result = createAdminInputSchema.safeParse({ ...valid, name: "   " });
    expect(result.success).toBe(false);
  });
});
