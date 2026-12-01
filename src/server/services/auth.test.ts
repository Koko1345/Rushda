import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/server/auth";
import {
  ConflictError,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import { registerUser, signIn } from "@/server/services/auth";

vi.mock("@/server/auth", () => ({
  auth: { api: { signUpEmail: vi.fn(), signInEmail: vi.fn() } },
}));

const signUpEmail = vi.mocked(auth.api.signUpEmail);
const signInEmail = vi.mocked(auth.api.signInEmail);
const headers = new Headers();

const validSignUp = {
  name: "Amina",
  email: " Amina@Example.com",
  password: "geheim1234",
  passwordConfirm: "geheim1234",
};

describe("registerUser", () => {
  beforeEach(() => {
    signUpEmail.mockReset();
    signUpEmail.mockResolvedValue({ user: { id: "u1" } } as never);
  });

  it("registriert mit bereinigter E-Mail und ohne Rolle", async () => {
    await expect(registerUser(validSignUp, headers)).resolves.toEqual({
      id: "u1",
    });
    expect(signUpEmail).toHaveBeenCalledWith({
      body: {
        name: "Amina",
        email: "amina@example.com",
        password: "geheim1234",
      },
      headers,
    });
  });

  it("schickt eine mitgegebene Rolle nicht an Better Auth weiter", async () => {
    await registerUser({ ...validSignUp, role: "ADMIN" }, headers);
    const body = signUpEmail.mock.calls[0]?.[0]?.body;
    expect(body).not.toHaveProperty("role");
  });

  it("meldet ungleiche Passwörter am Feld passwordConfirm", async () => {
    const error = await registerUser(
      { ...validSignUp, passwordConfirm: "anders1234" },
      headers,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).fieldErrors).toHaveProperty(
      "passwordConfirm",
    );
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("lehnt zu kurze Passwörter ab, ohne Better Auth aufzurufen", async () => {
    await expect(
      registerUser(
        { ...validSignUp, password: "kurz", passwordConfirm: "kurz" },
        headers,
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("übersetzt eine bereits vergebene E-Mail in einen ConflictError", async () => {
    signUpEmail.mockRejectedValue(
      new APIError("UNPROCESSABLE_ENTITY", {
        code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
        message: "User already exists",
      }),
    );
    await expect(registerUser(validSignUp, headers)).rejects.toBeInstanceOf(
      ConflictError,
    );
  });
});

describe("signIn", () => {
  beforeEach(() => {
    signInEmail.mockReset();
  });

  it("übersetzt falsche Zugangsdaten in eine deutsche Meldung", async () => {
    signInEmail.mockRejectedValue(
      new APIError("UNAUTHORIZED", {
        code: "INVALID_EMAIL_OR_PASSWORD",
        message: "Invalid email or password",
      }),
    );
    await expect(
      signIn({ email: "a@example.com", password: "falsch" }, headers),
    ).rejects.toEqual(
      new UnauthenticatedError("E-Mail oder Passwort ist falsch."),
    );
  });

  it("verlangt E-Mail und Passwort", async () => {
    await expect(signIn({}, headers)).rejects.toBeInstanceOf(ValidationError);
    expect(signInEmail).not.toHaveBeenCalled();
  });
});
