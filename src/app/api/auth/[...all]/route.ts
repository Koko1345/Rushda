import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth";

// Alle Better-Auth-Endpunkte unter /api/auth/* (Registrierung, Login, Logout, Session …).
export const { GET, POST } = toNextJsHandler(auth);
