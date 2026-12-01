import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { bearer } from "better-auth/plugins";
import { db } from "@/server/db";
import * as schema from "@/server/db/schema";
import { env } from "@/server/env";
import { passwordMaxLength, passwordMinLength } from "@/shared/schemas/auth";
import { defaultUserRole, userRoles } from "@/shared/schemas/user";

// Zentrale Better-Auth-Konfiguration. Doku: https://www.better-auth.com/docs
export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  // Nur in der Entwicklung: Anmelden auch vom Handy im Heimnetz
  // (http://192.168.x.x:3000). Sonst lehnt Better Auth die Anfrage ab, weil
  // sie nicht von BETTER_AUTH_URL kommt. In Produktion nie gesetzt.
  trustedOrigins:
    process.env.NODE_ENV === "development" ? ["http://192.168.*:3000"] : [],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
    // Unsere Tabellen heißen `users`, `sessions`, … (Mehrzahl).
    usePlural: true,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: passwordMinLength,
    maxPasswordLength: passwordMaxLength,
  },
  user: {
    additionalFields: {
      role: {
        type: [...userRoles],
        required: true,
        defaultValue: defaultUserRole,
        // Wichtig: Die Rolle kann bei Registrierung/Profil-Update NICHT vom
        // Nutzer mitgeschickt werden. Nur unser Server-Code ändert sie.
        input: false,
      },
    },
  },
  plugins: [
    // Erlaubt Anmeldung per `Authorization: Bearer <token>` – für die spätere Handy-App.
    bearer(),
    // Setzt Cookies auch aus Server Actions heraus. Muss das letzte Plugin sein.
    nextCookies(),
  ],
});
