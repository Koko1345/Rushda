import { z } from "zod";

// Rollen laut CLAUDE.md. Die Reihenfolge hier ist auch die Reihenfolge des Postgres-Enums.
export const userRoles = ["ADMIN", "TEACHER", "STUDENT"] as const;

export const userRoleSchema = z.enum(userRoles);

export type UserRole = z.infer<typeof userRoleSchema>;

// Jede neue Registrierung bekommt diese Rolle.
export const defaultUserRole: UserRole = "STUDENT";

// Rollen, die ein Admin über die Website vergeben darf. ADMIN gehört absichtlich
// nicht dazu – neue Admins entstehen nur über `pnpm admin:create`.
export const assignableRoles = ["STUDENT", "TEACHER"] as const;

export const setUserRoleSchema = z.object({
  userId: z.string().min(1, "Nutzer fehlt."),
  role: z.enum(assignableRoles, "Diese Rolle kann nicht vergeben werden."),
});

export type SetUserRoleInput = z.infer<typeof setUserRoleSchema>;

// Ein Eintrag in der Nutzerliste für Admins.
export const userListItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
  role: userRoleSchema,
  createdAt: z.date(),
});

export type UserListItem = z.infer<typeof userListItemSchema>;

// Anzeigenamen für die Oberfläche.
export const userRoleLabels: Record<UserRole, string> = {
  ADMIN: "Administrator",
  TEACHER: "Lehrer",
  STUDENT: "Student",
};
