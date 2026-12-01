import type { Metadata } from "next";
import { requirePageRole } from "@/server/auth/page";
import { listUsers } from "@/server/services/users";
import { userRoleLabels } from "@/shared/schemas/user";
import { RoleForm } from "./role-form";

// Titel erst nach der Rechteprüfung erzeugen, sonst verriete der Browser-Tab
// auch Unberechtigten, dass es diese Seite gibt.
export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN"]);
  return { title: "Nutzer – Rushda" };
}

const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" });

export default async function AdminUsersPage() {
  const admin = await requirePageRole(["ADMIN"]);
  const users = await listUsers(admin);
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
        Nutzer
      </h1>
      <div className="overflow-x-auto">
        <table className="w-full text-start text-sm">
          <thead className="border-b border-line text-ink-muted">
            <tr>
              <th className="py-2 pe-4 text-start font-medium">Name</th>
              <th className="py-2 pe-4 text-start font-medium">E-Mail</th>
              <th className="py-2 pe-4 text-start font-medium">Rolle</th>
              <th className="py-2 pe-4 text-start font-medium">Seit</th>
              <th className="py-2 text-end font-medium">
                <span className="sr-only">Aktionen</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-line">
                <td className="py-3 pe-4">{user.name}</td>
                <td className="py-3 pe-4">{user.email}</td>
                <td className="py-3 pe-4">{userRoleLabels[user.role]}</td>
                <td className="py-3 pe-4">
                  {dateFormat.format(user.createdAt)}
                </td>
                <td className="py-3 text-end">
                  {user.role !== "ADMIN" && user.id !== admin.id && (
                    <RoleForm userId={user.id} currentRole={user.role} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
