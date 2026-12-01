import "server-only";
import { isAPIError } from "better-auth/api";
import { auth } from "@/server/auth";
import {
  ConflictError,
  parseInput,
  UnauthenticatedError,
  ValidationError,
} from "@/server/errors";
import { signInSchema, signUpSchema } from "@/shared/schemas/auth";

// Registrierung, Anmeldung und Abmeldung für die Website-Formulare.
// Die eigentliche Arbeit (Passwort-Hash, Session) erledigt Better Auth; hier
// kommen deutsche Validierung und verständliche Fehler dazu.
// Die `headers` braucht Better Auth, um die Session dem Gerät zuzuordnen
// (bzw. beim Abmelden die richtige Session zu finden).

/** Legt ein neues Konto (immer Rolle STUDENT) an und meldet es direkt an. */
export async function registerUser(input: unknown, headers: Headers) {
  const data = parseInput(signUpSchema, input);
  try {
    const { user } = await auth.api.signUpEmail({
      body: { name: data.name, email: data.email, password: data.password },
      headers,
    });
    return { id: user.id };
  } catch (error) {
    throw translateAuthError(error);
  }
}

export async function signIn(input: unknown, headers: Headers) {
  const data = parseInput(signInSchema, input);
  try {
    await auth.api.signInEmail({
      body: { email: data.email, password: data.password },
      headers,
    });
  } catch (error) {
    throw translateAuthError(error);
  }
}

export async function signOut(headers: Headers) {
  await auth.api.signOut({ headers });
}

// Better-Auth-Fehlercodes → unsere Fehlerklassen mit deutschen Texten.
function translateAuthError(error: unknown): unknown {
  if (!isAPIError(error)) {
    return error;
  }
  switch (error.body?.code) {
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return new ConflictError(
        "Mit dieser E-Mail-Adresse gibt es bereits ein Konto.",
      );
    case "INVALID_EMAIL_OR_PASSWORD":
      // Absichtlich nicht verraten, ob die E-Mail existiert.
      return new UnauthenticatedError("E-Mail oder Passwort ist falsch.");
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
      return new ValidationError({
        password: ["Das Passwort hat eine ungültige Länge."],
      });
    case "INVALID_EMAIL":
      return new ValidationError({
        email: ["Bitte gib eine gültige E-Mail-Adresse ein."],
      });
    default:
      return error;
  }
}
