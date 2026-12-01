/**
 * Aussehen der Level-Seite (`/bereiche/<bereich>/<kurs>`) – zum Ausprobieren.
 *
 * - "cards": jede Lektion als eigene Karte („Lektion 1“ + Titel + Kurz-
 *   beschreibung), kein Lektionsbaum auf der Level-Seite (erst in einer
 *   Lektion), die Buchstaben-Übersicht steht in Lektion 1 von Level 1.
 * - "list": die frühere Ansicht – Lektionen als Liste in einem Kasten, Baum
 *   rechts, Buchstaben-Übersicht auf der Level-Seite über den Lektionen.
 *
 * Zurück zur früheren Ansicht = hier "list" eintragen; sonst ändert sich nichts.
 */
export const coursePageLayout: "cards" | "list" = "cards";
