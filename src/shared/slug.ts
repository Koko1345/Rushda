export const slugMaxLength = 80;

// Erlaubt: Kleinbuchstaben a–z, Ziffern, einzelne Bindestriche dazwischen.
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Macht aus einem Titel einen URL-Teil ("Slug"), z. B.
 * "Fiqh für Anfänger" → "fiqh-fuer-anfaenger", "ʿAqīda" → "aqida".
 * Gibt "" zurück, wenn nichts Lateinisches übrig bleibt (z. B. rein arabischer
 * Titel) – dann muss der Slug von Hand eingegeben werden.
 */
export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      // Deutsche Umlaute wie im Deutschen üblich umschreiben.
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      // Akzente/Umschrift-Zeichen abtrennen und entfernen: "ī" → "i", "é" → "e".
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      // Alles andere wird zu Bindestrichen, doppelte/äußere entfernen.
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, slugMaxLength)
      .replace(/-+$/, "")
  );
}
