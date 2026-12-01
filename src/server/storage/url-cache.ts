import "server-only";

// Zwischenspeicher für signierte Abruf-URLs.
// Warum: Jede Signatur kostet Rechenzeit (HMAC-Kette), und eine Seite wie die
// Buchstaben-Übersicht braucht über 100 davon. Außerdem ändert sich eine frisch
// signierte URL bei jedem Aufruf – dann kann der Browser Töne und PDFs nicht
// zwischenspeichern und lädt sie jedes Mal neu.
// Lösung: Eine URL wird wiederverwendet, solange sie noch mindestens die
// Hälfte ihrer Gültigkeit vor sich hat (bei 2 Stunden: mindestens 1 Stunde).
// Die Rechteprüfung passiert weiterhin VOR der Ausgabe – der Cache spart nur
// das erneute Signieren.

type Entry = { url: string; signedAt: number };

/** Obergrenze, damit der Speicher nicht unbegrenzt wächst. */
const maxEntries = 5000;

export class SignedUrlCache {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly now: () => number = Date.now) {}

  async get(
    key: string,
    expiresInSeconds: number,
    sign: () => Promise<string>,
  ): Promise<string> {
    const reuseForMs = (expiresInSeconds * 1000) / 2;
    const cached = this.entries.get(key);
    if (cached && this.now() - cached.signedAt < reuseForMs) {
      return cached.url;
    }
    const signedAt = this.now();
    const url = await sign();
    if (this.entries.size >= maxEntries) {
      // Ältesten Eintrag entfernen (eine Map behält die Einfügereihenfolge).
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    this.entries.delete(key);
    this.entries.set(key, { url, signedAt });
    return url;
  }

  get size() {
    return this.entries.size;
  }
}
