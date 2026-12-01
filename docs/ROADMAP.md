# Roadmap – Islamische Lernplattform

Jede Phase hat ein klares „Fertig, wenn …“. Erst wenn das erfüllt und committet ist,
beginnt die nächste Phase. Größere Phasen werden in einzelne Aufgaben zerlegt
(eine Aufgabe = eine Claude-Code-Sitzung bzw. ein Commit).

---

## Phase 0 – Projekt-Setup

- Next.js-Projekt mit TypeScript (strict), Tailwind, pnpm anlegen
- `docker-compose.yml` mit PostgreSQL und Garage (S3-Speicher) für die lokale Entwicklung
- Drizzle einrichten, erste leere Migration
- `.env.example`, ESLint, Prettier, Vitest
- Abschnitt „Befehle“ in `CLAUDE.md` mit den echten Befehlen füllen
- Git-Repository anlegen und mit Forgejo verbinden
- Ordnerstruktur für die spätere App anlegen: `src/server/services/` (Logik),
  `src/shared/` (zod-Schemas, Typen), `src/app/api/v1/` (JSON-API)

**Fertig, wenn:** `docker compose up -d` und `pnpm dev` laufen, die Startseite im
Browser erscheint und ein Beispieltest grün ist.

---

## Phase 1 – Login und Rollen

- Better Auth mit E-Mail + Passwort einrichten
- Feld `role` mit Standard `STUDENT`
- Seed-/CLI-Befehl, der den ersten `ADMIN` anlegt
- Hilfsfunktionen `getSession`, `requireRole`
- Seiten: Registrieren, Login, Logout, einfache Profilseite
- Admin-Seite: Nutzerliste, Rolle auf `TEACHER` setzen oder zurücknehmen

**Fertig, wenn:** Ein Student kann sich registrieren, der Admin kann ihn zum Lehrer
machen, und Tests belegen, dass ein Student die Admin-Seite nicht aufrufen kann.

---

## Phase 2 – Inhaltsstruktur

- Tabellen `sections`, `courses`, `lessons`, `course_teachers`
- Admin-Oberfläche: Bereiche, Kurse, Lektionen anlegen, bearbeiten, sortieren,
  veröffentlichen
- Admin kann Lehrer einem Kurs zuweisen
- Öffentliche Seiten: Übersicht der Bereiche → Kursliste → Kursseite → Lektion
  (Markdown-Inhalt)
- Unveröffentlichtes ist für Studenten unsichtbar
- Seed-Daten: Bereiche „Arabisch lesen“, „Fiqh“, „Aqida“ mit je einem Beispielkurs

**Fertig, wenn:** Man sich als Student von der Startseite bis in eine Lektion
durchklicken kann und ein Lehrer nur seine zugewiesenen Kurse bearbeiten kann
(durch Tests belegt).

---

## Phase 3 – Datei-Uploads

- Tabelle `materials`
- Zentrale Konfiguration der erlaubten Dateitypen und Größen
- Upload-Ablauf mit presigned URLs, wie in `CLAUDE.md` beschrieben, inkl.
  Prüfung des echten Dateityps nach dem Upload
- Upload-Oberfläche in der Lektionsbearbeitung mit Fortschrittsanzeige
- Anzeige in der Lektion: PDF-Viewer, Audio-Player, Video-Player, Bilder
- Materialien sortieren und löschen (Löschen entfernt auch die Datei im Speicher)

**Fertig, wenn:** Admin und zugewiesener Lehrer PDF, MP3 und MP4 hochladen können,
Studenten sie sehen, aber nicht hochladen können, und eine umbenannte
`.exe`-als-`.pdf` abgelehnt wird (durch Tests belegt).

---

## Phase 4 – Bereich „Arabisch lesen“

- Arabische Schrift (Amiri oder Noto Naskh Arabic) über `next/font`
- Wiederverwendbare Komponente für arabischen Text (`lang="ar"`, `dir="rtl"`,
  passende Größe)
- Buchstaben-Übersicht: alle Buchstaben mit ihren Formen (allein, Anfang, Mitte,
  Ende) und Audio-Aussprache
- Übungstypen, z. B.:
  - Buchstaben erkennen („Welcher Buchstabe ist das?“)
  - Harakat lesen (Fatha, Kasra, Damma, Sukun, Shadda, Tanwin)
  - Wörter Silbe für Silbe lesen mit Audio
- Übungen werden als Daten gespeichert, damit Admin/Lehrer neue anlegen können

**Fertig, wenn:** Ein Anfänger die Buchstaben-Übersicht durcharbeiten und
mindestens zwei Übungstypen mit Audio nutzen kann, auch auf dem Handy.

---

## Phase 5 – Lernfortschritt und Quizze

- Tabelle `lesson_progress`, Button „Lektion abgeschlossen“
- Fortschrittsbalken pro Kurs, „Weiterlernen“ auf der Startseite
- Einfache Quizze pro Lektion (Multiple Choice), von Admin/Lehrern erstellbar
- Ergebnisse speichern

**Fertig, wenn:** Ein Student sieht, wie weit er in jedem Kurs ist, und Quizze
ablegen kann.

---

## Zwischenschritte nach Phase 5 (erledigt)

Nicht im ursprünglichen Plan, auf Wunsch eingeschoben:

- **Neue Oberfläche** im Stil „A · Warm und ruhig“ (Design-Tokens, Dunkelmodus),
  schnellere Ladezeiten
- **PDF „wie ein Blatt“** (pdf.js) und Lektionstext als Papier
- **Lern-Feed, Paket 1:** Lehrer veröffentlichen Texte, Videos, Bilder, Audio;
  Hilfreich, Merken, Folgen; Lehrer-Kanäle
- **Lern-Feed, Paket 2:** Fragen und Kommentare (Lehrer-Antworten mit Video),
  Melden und Moderation, „Frage der Woche“, Benachrichtigungen
- **Konto und Notizen:** Passwort ändern, Konto löschen (DSGVO), private Notizen
  zu jeder Lektion; Melde-Limit, Aufräumen alter Benachrichtigungen; E2E-Tests
  laufen gegen einen Produktions-Build
- **Lesekurs komplett:** „Arabisch lesen“ in drei Kursen (30 Lektionen) – alle
  Buchstaben, alle Zeichen (Tanwīn, Madd, Shadda, Artikel, Waṣl …), Sätze und erste
  Suren bis Āyat al-Kursī; neue Übungsart „Sätze und Verse lesen“ mit Mushaf-Schrift.
  Offen: echte Aufnahmen, Prüfung und Freigabe der Qur'an-Lektionen durch einen Lehrer
- **Lernen und Lehren:** Karteikarten mit Wiederholung in Abständen (Leitner),
  Tagesziel und Serie, Suche über alle Inhalte, Lehrer-Dashboard (Statistik),
  Fragen-Übersicht für Lehrer

---

## Phase 6 – Betrieb (Deployment)

- VPS einrichten (z. B. Hetzner), SSH-Zugang nur per Schlüssel, Firewall
- Produktions-`docker-compose.yml` mit App, Postgres und Reverse Proxy (Caddy) für HTTPS
- Dateispeicher in Produktion (Hetzner Object Storage oder Garage auf dem VPS)
- Domain auf den VPS zeigen lassen
- Automatische Backups von Datenbank und Dateien, inklusive getesteter
  Wiederherstellung
- Impressum und Datenschutzerklärung (in Deutschland Pflicht bei öffentlicher Seite)
- E-Mail-Versand (SMTP) und damit **„Passwort vergessen“** (Link per E-Mail,
  1 Stunde gültig, verrät nicht, ob eine Adresse registriert ist)

**Fertig, wenn:** Die Seite unter der eigenen Domain per HTTPS erreichbar ist und
ein Backup erfolgreich wiederhergestellt wurde.

---

## Später / Ideen

- Mehrsprachige Oberfläche (Deutsch, Arabisch, Englisch)
- Termine/Live-Unterricht: einfacher Kalender mit Links zu Online-Treffen
- Videos in mehreren Qualitätsstufen (Streaming)
- Zertifikate nach abgeschlossenen Kursen
- Offline-Nutzung als Web-App (PWA) – schneller Zwischenschritt vor einer echten App

## Phase 7 (später) – Handy-App

- Technik entscheiden, z. B. **React Native mit Expo** (gleiche Sprache wie die
  Website, eine Codebasis für iOS und Android)
- App nutzt ausschließlich die JSON-API unter `/api/v1/` und die gemeinsamen
  Schemas aus `src/shared/`
- Anmeldung per Token statt Cookie
- Audio und PDFs offline speichern können (wichtig für den Arabisch-Bereich)
- Veröffentlichung im App Store und Google Play (Entwicklerkonten nötig)

**Fertig, wenn:** Ein Student sich in der App anmelden, Kurse öffnen und seinen
Fortschritt sehen kann, der mit der Website übereinstimmt.
