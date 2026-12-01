"use client";

import { useEffect } from "react";
import { markNotificationsReadAction } from "@/app/actions/community";
import { notificationsReadEvent } from "@/components/layout/notification-bell";

/**
 * Markiert nach dem Anzeigen alle Benachrichtigungen als gelesen. Bewusst
 * nicht beim Rendern auf dem Server: Ein GET soll nichts verändern (Browser
 * laden Seiten manchmal vorab). Die Seite wird danach NICHT neu geladen –
 * so bleiben die neuen Einträge hervorgehoben; nur die Glocke springt auf 0.
 */
export function MarkRead() {
  useEffect(() => {
    void markNotificationsReadAction().then((result) => {
      if (!result.message) {
        window.dispatchEvent(new Event(notificationsReadEvent));
      }
    });
  }, []);
  return null;
}
