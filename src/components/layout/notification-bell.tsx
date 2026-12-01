"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";

/** Ereignis, sobald die Benachrichtigungen als gelesen gespeichert sind. */
export const notificationsReadEvent = "dar-al-ilm:notifications-read";

/**
 * Glocke mit Zähler. Die Zahl kommt vom Server (Kopfzeile); nach dem Öffnen
 * von /benachrichtigungen springt sie sofort auf 0 – ohne die Seite neu zu
 * laden (sonst wäre die Hervorhebung der neuen Einträge gleich wieder weg).
 */
export function NotificationBell({ unread }: { unread: number }) {
  // Merkt sich, welcher Server-Stand schon als gelesen gilt. Kommt ein neuer
  // Stand (z. B. nach dem Neuladen), zählt wieder dieser.
  const [clearedFor, setClearedFor] = useState<number | null>(null);
  const count = clearedFor === unread ? 0 : unread;

  useEffect(() => {
    const clear = () => setClearedFor(unread);
    window.addEventListener(notificationsReadEvent, clear);
    return () => window.removeEventListener(notificationsReadEvent, clear);
  }, [unread]);

  return (
    <Link
      href="/benachrichtigungen"
      aria-label={
        count > 0 ? `Benachrichtigungen (${count} neu)` : "Benachrichtigungen"
      }
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted transition hover:bg-surface-muted hover:text-ink"
    >
      <Icon name="bell" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-fill px-1 text-[10px] font-semibold text-on-brand-fill"
        >
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
