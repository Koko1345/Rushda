import type { Metadata } from "next";
import Link from "next/link";
import { requirePageUser } from "@/server/auth/page";
import { listNotifications } from "@/server/services/notifications";
import { MarkRead } from "./mark-read";

export const metadata: Metadata = { title: "Benachrichtigungen – Rushda" };

const timeFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Berlin",
});

export default async function NotificationsPage() {
  const user = await requirePageUser();
  const items = await listNotifications(user);
  const unread = items.some((item) => !item.read);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="eyebrow">Lern-Feed</p>
        <h1 className="page-title">Benachrichtigungen</h1>
      </header>
      {/* Beim Öffnen als gelesen markieren – die Hervorhebung bleibt, bis man die Seite verlässt. */}
      {unread && <MarkRead />}
      {items.length === 0 ? (
        <p className="card p-6 text-ink-muted">
          Noch nichts Neues. Hier erscheinen Antworten auf deine Fragen und neue
          Beiträge der Lehrer, denen du folgst.
        </p>
      ) : (
        <ul
          aria-label="Benachrichtigungen"
          className="card flex flex-col divide-y divide-line overflow-hidden"
        >
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className={`flex gap-3 p-4 hover:bg-surface-muted sm:px-5 ${item.read ? "" : "bg-brand-soft/60"}`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-2 h-2 w-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-brand-fill"}`}
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-ink">
                    {!item.read && <span className="sr-only">Neu: </span>}
                    {item.text}
                  </span>
                  <span className="text-xs text-ink-subtle">
                    {timeFormat.format(new Date(item.createdAt))}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
