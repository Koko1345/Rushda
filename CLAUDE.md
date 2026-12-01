# CLAUDE.md – Islamische Lernplattform

Diese Datei beschreibt das Projekt für Claude Code. Lies sie zu Beginn jeder Sitzung
und halte dich an alle Regeln. Der detaillierte Fahrplan steht in `docs/ROADMAP.md`.

> **Neuer Rechner / frisch geklont?** Zum Einrichten im Projektordner der Reihe nach:
> `corepack enable pnpm`, `pnpm install`, `pnpm dev:setup` (legt `.env` mit Zufallswerten an,
> startet Docker, Datenbank, Speicher, Startdaten, Testkonten – siehe `scripts/dev-setup.ts`),
> dann `pnpm dev` → http://localhost:3000. Voraussetzung: Node ≥ 24 und **laufendes** Docker
> Desktop. Eine `.env` von jemand anderem ist nicht nötig.

## Was wir bauen

Eine Lernplattform als Website mit mehreren **Bereichen**, z. B.:

- Arabisch lesen (Buchstaben, Harakat, Silben, Wörter – mit Audio)
- Wissen – ʿIlm (Fiqh, Aqida, … als Levels)
- Exklusive Inhalte
- weitere Bereiche (Sira, Tajwid, …), die ein Admin im Browser anlegen kann

Hierarchie der Inhalte: **Bereich → Kurs → Lektion → Materialien**
(Materialien = PDF, Audio, Video, Bild, Text).

Die Oberflächensprache ist **Deutsch**. Inhalte können Deutsch und Arabisch mischen.

## Rollen und Rechte (verbindlich)

| Rolle     | Darf                                                                                    |
| --------- | --------------------------------------------------------------------------------------- |
| `ADMIN`   | alles: Bereiche/Kurse/Lektionen anlegen, Dateien hochladen, Lehrer ernennen, löschen    |
| `TEACHER` | Lektionen bearbeiten und Dateien hochladen – **nur in Kursen, die ihm zugewiesen sind** |
| `STUDENT` | Inhalte ansehen, Lernfortschritt speichern, Quizze machen – **niemals hochladen**       |

- Neue Registrierungen bekommen immer `STUDENT`.
- Nur ein `ADMIN` kann jemanden zum `TEACHER` machen und ihm Kurse zuweisen.
- Der erste Admin wird per Seed-Skript bzw. CLI-Befehl angelegt, nicht über die Website.
- Rechte werden **immer auf dem Server** geprüft (in jeder Server Action / jedem Route
  Handler). Ein versteckter Button im Frontend ist keine Rechteprüfung.

## Tech-Stack

- **Next.js** (App Router) mit **TypeScript** im `strict`-Modus
- **PostgreSQL** als Datenbank, **Drizzle ORM** für Schema und Migrationen
- **Better Auth** für Login, Sessions und Rollen
- **S3-kompatibler Speicher** für Dateien: lokal **Garage**, in Produktion z. B.
  Hetzner Object Storage. (Ursprünglich war MinIO geplant; dessen Community Edition
  ist seit 2026 archiviert und hat keine Docker-Images mehr.) Der App-Code spricht nur
  das S3-Protokoll und darf nichts Garage-Spezifisches voraussetzen.
- **Tailwind CSS** für das Styling
- **zod** zur Validierung aller Eingaben
- **Vitest** für Unit-Tests, **Playwright** für End-to-End-Tests der wichtigsten Abläufe
- **Docker Compose** für lokale Dienste (Postgres, Garage) und später für den Betrieb
- Paketmanager: **pnpm**

Keine weiteren Abhängigkeiten ohne Rückfrage hinzufügen. Wenn eine neue Bibliothek
sinnvoll wäre: kurz begründen, Alternativen nennen und auf Zustimmung warten.

## Datenmodell (Ausgangspunkt, darf nach Absprache erweitert werden)

- `users` – von Better Auth verwaltet, plus Feld `role` (`ADMIN` | `TEACHER` | `STUDENT`)
- `sections` – Bereich: `id`, `slug`, `title`, `titleAr` (optional), `description`, `sortOrder`,
  `parentId` (optional, RESTRICT: Unterbereich von … – nur **eine** Ebene, z. B.
  Arabisch → Lesen/Verstehen; Regeln im Service `structure.ts`)
- `courses` – `id`, `sectionId`, `slug`, `title`, `description`, `published`, `sortOrder`
- `lessons` – `id`, `courseId`, `slug`, `title`, `summary` (Kurzbeschreibung für die
  Lektionskarte, höchstens 200 Zeichen, leer = keine; wie der Titel auch für Besucher
  sichtbar), `goal` (Lernziel, höchstens 200 Zeichen: ein Satz „Ich kann …“ über dem
  Knopf „Lektion abgeschlossen“ – nur bei vollem Zugriff, leer = allgemeiner Hinweis;
  Startdaten in `src/server/seed/lesson-goals.ts`, Seed füllt nur leere Felder),
  `content` (Markdown), `published`, `freePreview` (Probelektion), `sortOrder`
- `materials` – `id`, `lessonId`, `type` (`PDF` | `AUDIO` | `VIDEO` | `IMAGE` | `OTHER`),
  `title` (Anzeigename), `storageKey`, `originalFilename`, `mimeType` (per Magic Bytes
  bestätigt), `sizeBytes` (bigint), `uploadedById` (bei Kontolöschung `NULL`),
  `sortOrder`, `createdAt`, `updatedAt`. Lektionen mit Dateien lassen sich nicht löschen.
- `course_teachers` – Zuordnung `userId` ↔ `courseId` (welcher Lehrer darf wo hochladen)
- `pronunciations` – Aussprache-Bibliothek: `text` (normalisiert per `pronunciationKey`,
  eindeutig), `storageKey`, `mimeType`, `sizeBytes`, `uploadedById`. Eine Aufnahme je
  arabischem Text; Buchstaben-Übersicht und Übungen schlagen hier nach.
- `exercises` – Übungen einer Lektion: `lessonId` (RESTRICT), `type`
  (`LETTER_RECOGNITION` | `HARAKAT_READING` | `SYLLABLE_READING` | `TEXT_READING` |
  `READING_GRID`), `title`, `data`
  (jsonb, Form je Typ in `src/shared/schemas/exercises.ts`, beim Speichern UND Lesen
  mit zod geprüft), `sortOrder`. Lektionen mit Übungen lassen sich nicht löschen.
- `lesson_progress` – `userId`, `lessonId`, `completedAt`; Primärschlüssel aus beiden.
  CASCADE bei Konto- und Lektionslöschung (Fortschritt blockiert nichts).
- `quizzes` – höchstens eins je Lektion (`lessonId` eindeutig, RESTRICT), `title`,
  `questions` (jsonb: Fragen mit 2–6 Antworten, genau eine richtig, optionale
  Erklärung; Schema in `src/shared/schemas/quizzes.ts`).
- Lern-Feed: `teacher_profiles` (`userId`, `slug` für `/lehrer/<slug>`, `bio`),
  `posts` (`authorId` RESTRICT, `sectionId` RESTRICT, `lessonId` SET NULL, `type`
  TEXT|VIDEO|IMAGE|AUDIO, `title`, `body` Markdown, höchstens ein Medium
  `media*` im Speicher unter `posts/`, `status` DRAFT|PUBLISHED, `publishedAt`,
  Moderation `hiddenAt`/`hiddenReason`/`hiddenById`), `follows`, `post_reactions`
  („Hilfreich“), `post_bookmarks` („Merken“) – die letzten drei CASCADE.
  `posts.poll` (jsonb, optional): „Frage der Woche“ mit 2–6 Antworten, `correctOptionId`,
  `explanation` (Schema in `src/shared/schemas/community.ts`).
- Lern-Feed Paket 2: `post_comments` (`postId`/`authorId` CASCADE, `parentId` auf
  einen Kommentar – nur **eine** Antwortebene, `body`, optional ein Medium `media*`,
  `isTeacherAnswer`, `editedAt`, Moderation `hidden*`), `reports` (`postId` oder
  `commentId`, `reporterId`, `reason` HARASSMENT|MISINFORMATION|SPAM|OTHER, `details`,
  `status` OPEN|RESOLVED|DISMISSED), `post_poll_answers` (PK `postId`+`userId`,
  `optionId`), `notifications` (`userId`, `type`, `actorId`, `postId`, `commentId`,
  `detail`, `readAt`).
- Volltextsuche: `sections`, `courses`, `lessons`, `posts` haben je eine berechnete
  Spalte `search_vector` (tsvector, `GENERATED ALWAYS AS … STORED`, GIN-Index;
  Ausdruck in `src/server/db/schema/search.ts`). Titel zählen mehr (Gewicht A).
- `lesson_notes` – persönliche Notiz je Nutzer und Lektion: `userId`, `lessonId` (beide
  CASCADE, zusammen Primärschlüssel), `body` (höchstens 10.000 Zeichen), `updatedAt`.
- Karteikarten/Tagesziel: `flashcards` (Lehrer-Karten: `lessonId` RESTRICT, `front`,
  `back`, `audioText` optional), `flashcard_progress` (PK `userId`+`cardKey`, `box`
  1–5, `dueOn` als Kalendertag, `firstReviewedOn`), `learning_goals` (`userId`,
  `dailyGoal` 5|10|20), `daily_activity` (PK `userId`+`day`, `steps`, `goal` des Tages).
- `quiz_attempts` – jeder Versuch: `quizId` (CASCADE), `userId` (CASCADE), `answers`,
  `snapshot` (Kopie der Fragen zum Zeitpunkt der Abgabe), `score`, `total`.

Unveröffentlichte Kurse/Lektionen (`published = false`) sind für Studenten unsichtbar.

Sichtbarkeit (verbindlich, zentral in den Zugriffsregeln umgesetzt und getestet):

| Wer                     | sieht                                                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Besucher (nicht angem.) | veröffentlichte Bereiche/Kurse/Lektionstitel; **Inhalt nur von Probelektionen** (`freePreview`), sonst Anfang + Hinweis zur Registrierung |
| `STUDENT`               | alles Veröffentlichte vollständig                                                                                                         |
| `TEACHER`               | zusätzlich Unveröffentlichtes in **seinen** Kursen                                                                                        |
| `ADMIN`                 | alles                                                                                                                                     |

- Bereiche ohne sichtbaren Kurs werden ausgeblendet (kein eigenes `published`-Feld) –
  außer als Karte „Bald verfügbar“ **ohne Link** (Bereichsseite bleibt 404): auf der
  Startseite (`listSections(actor, { topLevel: true })`, API `?topLevel=1` – nur
  oberste Bereiche, mit `subsectionTitles`) und als Unterbereich auf der Seite des
  übergeordneten Bereichs (`getSection` liefert `subsections`). Ein Bereich mit
  Unterbereichen ist sichtbar, auch ohne eigene Kurse. Pfad-Navigation:
  Start › Arabisch › Lesen › Level (`section.parent`).
- Übungen und ihre Aufnahmen folgen der Lektion: Besucher bekommen sie nur bei
  Probelektionen, sonst nur die Anzahl. Die Buchstaben-Übersicht (`/buchstaben`,
  `/api/v1/alphabet`) ist für alle sichtbar.
- Fortschritt: nur Angemeldete, nur für sichtbare Lektionen, nur der eigene (Nutzer-ID
  immer aus der Session). Es zählen nur sichtbare Lektionen.
- Quizze: Die richtigen Antworten verlassen den Server erst NACH dem Abgeben
  (`questionsWithoutAnswers`); bewertet wird nur im Service (`gradeQuiz`). Besucher
  sehen in Probelektionen nur einen Hinweis, abgeben können nur Angemeldete.
  Bearbeiten wie Lektionen; löschen ohne Ergebnisse auch Lehrer, mit Ergebnissen
  nur ADMIN (Ergebnisse werden mitgelöscht).
- **Statistik / Lehrer-Dashboard** (`/verwaltung/statistik`, Service
  `teaching-stats.ts`, Logik `src/shared/teaching-stats.ts`): nur ADMIN und die dem
  Kurs zugewiesenen Lehrer (fremde Kurse = 404). Zeigt je Lektion, wie viele
  abgeschlossen haben, je Quiz Durchschnitt und schwierigste Fragen (nur Zahlen,
  keine Namen) und eine Studentenliste mit Name, Fortschritt, Quiz-Durchschnitt
  (letzter Versuch je Quiz). Gezählt werden nur Konten mit Rolle STUDENT.
- **Karteikarten** (`/wiederholen`, Services `review.ts`, `flashcards.ts`, Logik
  `src/shared/flashcards.ts`): Leitner-System, 5 Fächer, Abstände 1/2/4/8/16 Tage;
  „Nochmal“ → Fach 1, heute erneut. Karten entstehen NUR aus dem eigenen Lernen:
  aus **abgeschlossenen**, sichtbaren Lektionen (Buchstaben/Silben/Wörter der
  Übungen + Lehrer-Karten) und aus **falsch beantworteten Quizfragen** (sofort
  fällig). Höchstens 10 neue Karten pro Tag. Bewertet werden darf nur eine Karte,
  die der Nutzer gerade hat (sonst 404). Lehrer-Karten pflegen ADMIN und
  zugewiesene Lehrer im Lektions-Editor (wie Übungen, auch löschen); Lektionen mit
  Karten lassen sich nicht löschen.
- **Tagesziel und Serie** (`activity.ts`): Lernschritt = Karte bewertet, Lektion
  erstmals abgeschlossen, Quiz abgegeben. Tage nach Europe/Berlin. Serie = Tage in
  Folge mit erreichtem Ziel (Ziel des jeweiligen Tages); ist heute noch offen, zählt
  sie bis gestern. Sanft gestaltet (keine Warnungen). Nur für den Nutzer selbst.
- **Suche** (`/suche?q=…`, `GET /api/v1/search`, Service `search.ts`): PostgreSQL-
  Volltextsuche mit deutschen Wortstämmen und Präfix („vok“ findet „Vokale“).
  Arabisch ohne Harakat/Tatweel, Alif-Formen vereinheitlicht – in JS
  (`src/shared/search.ts`) und SQL **dieselben** Regeln. Sichtbarkeit wie überall:
  Besucher finden gesperrte Lektionen und Beiträge nur über den **Titel** und
  bekommen keinen Textausschnitt. Treffer im Ausschnitt stehen zwischen ⟦ ⟧ (kein
  HTML); die Oberfläche markiert sie. Suchwörter werden auf Buchstaben/Ziffern
  reduziert – keine tsquery-Sonderzeichen.
- **Fragen-Übersicht** (`/verwaltung/fragen`, Service `questions.ts`): oberste
  Kommentare anderer unter den eigenen Beiträgen (Admin: alle). „Offen“ = keine
  Antwort des Beitrags-Lehrers und keine als „Antwort des Lehrers“ markierte.
- **Lern-Feed** (Regeln zentral in `src/server/auth/post-access.ts`):
  Veröffentlichen nur `TEACHER` (nur in Bereichen mit eigenem Kurs) und `ADMIN`
  (überall); veröffentlichte Beiträge sind **sofort** sichtbar (keine Freigabe),
  Entwürfe nur für Verfasser und Admin. Besucher sehen nur eine Vorschau (Titel,
  Lehrer, Bereich – kein Text, kein Medium, keine Signaturen); Angemeldete alles.
  Hilfreich/Merken/Folgen nur angemeldet und nur bei öffentlichen Beiträgen.
  Bearbeiten/Löschen: Verfasser (solange Lehrer) und Admin; Ausblenden mit Grund
  nur Admin. Medien laufen über denselben Upload-Weg wie Lektionsdateien
  (Ticket-Ziel `post`).
- **Fragen und Kommentare** (ebenfalls in `post-access.ts`): schreiben alle
  Angemeldeten unter öffentlichen Beiträgen, sofort sichtbar, höchstens 10 pro
  Minute. Antworten auf Antworten hängen am obersten Kommentar (eine Ebene).
  Bearbeiten nur der Verfasser und nur **5 Minuten** lang (danach „bearbeitet“).
  Löschen: Verfasser, Lehrer des Beitrags, Admin. „Antwort des Lehrers“ markieren
  sowie Video/Bild/Audio anhängen: nur der Lehrer des Beitrags (an eigene
  Kommentare) und der Admin – **Studenten hängen nie Dateien an** (Ticket-Ziel
  `comment`).
- **Melden und Moderation**: Angemeldete melden fremde Beiträge/Kommentare (pro
  Inhalt eine offene Meldung je Person). Nur der Admin entscheidet unter
  `/verwaltung/moderation`: ausblenden (Grund Pflicht, der Verfasser wird mit
  Grund benachrichtigt) oder abweisen. Ausgeblendete Kommentare sehen nur ihr Verfasser und der Admin;
  ihre Antworten verschwinden für alle anderen mit.
- **Frage der Woche**: Die Lösung verlässt den Server erst, wenn man geantwortet
  hat (Bewertung auf dem Server, eine Antwort pro Person). Hat jemand
  geantwortet, lässt sich die Frage nicht mehr ändern.
- **Benachrichtigungen** (nur in der App, kein E-Mail/Push): Kommentar unter
  eigenem Beitrag, Antwort auf eigenen Kommentar, neuer Beitrag eines gefolgten
  Lehrers (einmal pro Beitrag), eigener Inhalt ausgeblendet. Glocke in der
  Kopfzeile, Liste unter `/benachrichtigungen`; Öffnen markiert alles als gelesen.
- **Notizen** (`src/server/services/notes.ts`): streng privat – Nutzer-ID immer aus
  der Session, kein Weg zu fremden Notizen (auch nicht für Admins). Nur für
  Angemeldete und nur zu sichtbaren Lektionen; leerer Text löscht die Notiz.
  Speichern automatisch beim Tippen; Liste im Profil („Meine Notizen“).
- **Eigenes Konto** (`src/server/services/account.ts`): Passwort ändern (altes
  Passwort nötig, danach werden alle anderen Sitzungen abgemeldet). Konto löschen
  (DSGVO Art. 17) mit Passwort-Bestätigung: löscht alles, was nur dem Nutzer gehört
  (per CASCADE), bei Lehrern auch die eigenen Beiträge samt Kommentaren und Medien;
  Lektionsdateien/Aufnahmen bleiben ohne Verfasser. **Admins können sich nicht
  selbst löschen.** „Passwort vergessen“ kommt erst mit E-Mail-Versand (Phase 6).
- Spam-Schutz: höchstens 10 Kommentare pro Minute, 10 Meldungen pro Stunde.
- Benachrichtigungen: Beim Öffnen von `/benachrichtigungen` als gelesen gespeichert,
  ohne die Seite neu zu laden (neue Einträge bleiben hervorgehoben, die Glocke
  springt auf 0). Gelesene werden nach 90 Tagen gelöscht (beim Markieren).
- Übungen anlegen/bearbeiten/löschen: wie Lektionen (ADMIN, zugewiesene Lehrer – auch
  löschen). Die Aussprache-Bibliothek (`/verwaltung/aussprache`) pflegt nur der ADMIN;
  Lehrer sehen sie und die Liste „Fehlt noch“ (nur mit Übungen aus ihren Kursen).
  **Mehrere Aufnahmen hochladen** (`bulk-upload.tsx`, nur ADMIN): bis zu 100
  Dateien, Zuordnung über den Dateinamen (`src/shared/pronunciation-matching.ts`:
  arabischer Text, sonst Umschrift – erst streng mit ā = „aa“, dann locker),
  Rest per Hand; jede Datei geht einzeln durch den normalen Upload-Weg (keine
  neue Route), höchstens 3 gleichzeitig (`runLimited`). Umschriften liefert
  `exerciseAudioEntries` bzw. `alphabetPronunciationEntries`.
- Lehrer dürfen in ihren Kursen Lektionen anlegen, bearbeiten, sortieren und
  veröffentlichen, aber **nicht löschen**. Kurse und Bereiche verwaltet nur der Admin.
- In der Oberfläche heißen Kurse **„Level“** (Verwaltung, Statistik, Meldungen);
  im Code bleibt es `course`. Level-Nummer = Position in der Kursreihenfolge.
- **Lektion verschieben** (`moveLesson` in `lessons.ts`, Editor „Level wechseln“,
  `POST /api/v1/lessons/<id>/move`): nur in ein anderes Level **desselben
  Bereichs** (Beiträge verweisen auf Lektionen ihres Bereichs), ans Ende. ADMIN
  immer, Lehrer nur, wenn ihm alter UND neuer Kurs zugewiesen sind. Alles an der
  Lektion wandert mit; vergebener Slug im Ziel → „-2“ usw. (Adresse ändert sich).
- Wird einem Lehrer die Rolle entzogen, werden seine `course_teachers`-Einträge gelöscht.
- Sortieren in der Verwaltung per Drag-and-Drop (mit Tastatur-Alternative).
- Löschen nur, wenn leer (Bereich ohne Kurse, Kurs ohne Lektionen) – in der DB per
  `ON DELETE RESTRICT` abgesichert.
- URLs: öffentlich `/bereiche/<bereich>/<kurs>/<lektion>`, Verwaltung `/verwaltung/…`
  (Admin + Lehrer), Nutzerverwaltung `/admin/nutzer` (nur Admin).

## Regeln für Datei-Uploads (sicherheitskritisch)

1. Hochladen dürfen nur `ADMIN` und zugewiesene `TEACHER` – serverseitig prüfen.
2. Erlaubte Typen und Höchstgrößen (zentral in einer Konfigurationsdatei definieren):
   - PDF: `application/pdf`, max. 50 MB
   - Audio: `audio/mpeg`, `audio/mp4`, `audio/ogg`, `audio/wav`, max. 100 MB
   - Video: `video/mp4`, `video/webm`, max. 2 GB
   - Bild: `image/png`, `image/jpeg`, `image/webp`, max. 10 MB
   - **Kein** SVG, HTML, JavaScript oder ausführbare Dateien.
3. Upload-Ablauf: Server prüft Rechte, Typ und Größe → erzeugt eine kurzlebige
   **presigned PUT-URL** → Browser lädt direkt in den Speicher → Browser meldet den
   Abschluss → Server prüft das Objekt (Größe, tatsächlicher Dateityp anhand der
   ersten Bytes) und legt erst dann den `materials`-Eintrag an. Ungültige Objekte
   werden wieder gelöscht.
4. Dateinamen im Speicher sind zufällige IDs (`storageKey`), nie der Originalname.
5. Der Bucket ist **privat**. Abrufen nur über kurzlebige signierte URLs, die der
   Server erst nach Rechteprüfung ausgibt.

## Arabisch und RTL

- Jeder arabische Text bekommt `lang="ar"` und `dir="rtl"`, auch einzelne Wörter
  mitten in deutschem Text.
- Arabische Schrift: **Amiri** oder **Noto Naskh Arabic**, eingebunden über `next/font`.
  Harakat müssen sauber und gut lesbar sein → arabischen Text deutlich größer setzen
  als deutschen (Richtwert: 1,4–1,8-fache Schriftgröße, großzügige Zeilenhöhe).
- In Tailwind **logische Eigenschaften** verwenden (`ms-*`, `me-*`, `ps-*`, `pe-*`,
  `start-*`, `end-*`) statt `ml-*`/`mr-*`, damit Layouts in beide Richtungen funktionieren.
- Im Bereich „Arabisch lesen“ muss zu Buchstaben/Wörtern eine Audio-Aussprache
  abspielbar sein.
- Umgesetzt: Schrift **Noto Naskh Arabic** (`layout.tsx`, CSS-Variable `--font-arabic`,
  gilt für jedes `:lang(ar)`); Komponente `ArabicText` mit Größenstufen
  (`inline`/`lg`/`xl`/`display` – jede mit eigener Zeilenhöhe für die Harakat).
- **Qur'an-Text** in Mushaf-Schreibweise (Ḥafṣ ʿan ʿĀṣim) mit der Schrift **Amiri Quran**
  (`--font-quran`, Klasse `quran`; Übungen mit `quran: true`). Kein Tatweel im
  Qur'an-Text – `pronunciationKey` entfernt es. Qur'an-Lektionen kommen als
  **Entwurf** in die Startdaten und werden erst nach Abgleich mit einem gedruckten
  Mushaf durch einen Lehrer veröffentlicht.
- Übungsart **„Sätze und Verse lesen“** (`TEXT_READING`): Zeilen aus Wörtern (Text,
  Umschrift, Bedeutung), Übersetzung, Versnummer. Aufnahmen für jedes Wort und die
  ganze Zeile (Schlüssel = Wörter mit Leerzeichen, höchstens 600 Zeichen – lange Verse
  in Abschnitte teilen). Umschrift so, wie im Zusammenhang gelesen (_bismi llāhi_).
- **Level 2 und 3 gekürzt** (28.11.2026, Wunsch des Nutzers): Level 2 = Tanwīn,
  Lange Vokale, Madd-Zeichen, Sonnen-/Mondbuchstaben, Hamzat al-waṣl, Das Wort
  Allāh, Kleines Alif; Level 3 = Lange Wörter, Kurze Sätze, Fātiḥa,
  Ikhlāṣ/Falaq/Nās, Kauthar/ʿAṣr/Naṣr, Āyat al-Kursī. Gestrichen: Geschlossene
  Silben, Shadda-Vertiefung, Doppellaute, Hā als Pronomen, Tāʾ marbūṭa/Alif
  maqṣūra, Die Schreibweise im Mushaf, Ḥurūf muqaṭṭaʿa – alte Datenbanken:
  `scripts/remove-level2-3-lessons.ts`.
- **Level 1 „Das arabische Alphabet“** (`src/server/seed/arabic/alphabet.ts`,
  Reihenfolge wie in den Lese-Heften): Das Alphabet (Probelektion) → Alphabet
  gemischt (Umdreh-Karten) → Aufgaben zu den Buchstaben (vier Aufgaben mit je
  sieben Buchstaben in Alphabet-Reihenfolge, sehen und hören gemischt –
  `letterTaskExercises` –, dann „Alle 28 Buchstaben“; Quiz aus den Fragen der
  früheren `letterGroupLessons`) →
  Buchstaben an verschiedenen Stellen (beginnt mit Karten aller 28 in den
  Stellungen Anfang/Mitte/Ende: Markdown-Block `buchstaben-formen` →
  `LetterFormsGrid`, erzeugt aus `letterForms`; auch in anderen Texten nutzbar) → Die kurzen Vokale (Harakat) (was welche Ḥaraka ist; Tabelle mit
  Beispielen بَ وَ يَ … zum Anhören: Block `harakat-tabelle` → `HarakatTable`,
  Aufnahmen signiert `getLesson` über `contentBlockAudioTexts` in
  `src/shared/content-blocks.ts`, nur bei vollem Zugriff; dann „So liest du eine
  Silbe“ und „Ganze Wörter“; Übungen: Lesetafel aller Buchstaben mit
  `splitWords`, EINE Auswahl-Übung „Harakat lesen: alle Buchstaben“ (jeder
  Buchstabe einmal, Ḥaraka reihum; bis 01.12.2026 vier Gruppen – alte Datenbanken:
  `scripts/lesson5-one-harakat-task.ts`), dann die Wort-Tafeln „getrennt und
  zusammen“ und „Wörter mit Fatha/Kasra/Ḍamma“ (`shortVowelWordGrids`, bis
  28.11.2026 eigene Lektion „Lesetraining: kurze Vokale“ – alte Datenbanken:
  `scripts/merge-lesson7.ts`, vor `pnpm db:seed`); seit 01.12.2026 ohne Quiz (alte Datenbanken: Quiz in der Verwaltung löschen).
  Seit 25.11.2026 mit der früheren Lektion „Die Harakat an den Buchstaben“
  zusammengelegt – alte Datenbanken: `scripts/merge-harakat-lessons.ts`) → Ähnliche Laute
  (Paare zum Anhören und Vergleichen: Block `laute-vergleich` →
  `SoundPairsTable`, je die Silbe mit Fatḥa, z. B. سَ – صَ; Paare `soundPairs` in
  `content-blocks.ts`; Hinweis auf die Makhārij in Lektion 1; EINE Hör-Übung
  „Hören: ähnliche Laute“ mit `groups` – alte Datenbanken:
  `scripts/lesson6-one-exercise.ts`) → Das Sukūn → Die Shadda (Sukūn und Shadda beginnen mit je zwei Lesetafeln der Wörter, Shadda seit 01.12.2026 ohne Silben-Übung; Sukūn seit 01.12.2026 ohne Quiz –
  Sukūn getrennt → zusammen, Shadda ohne Teile, weil رَبْ + بَ nicht رَبَّ ergibt;
  der Textbaustein `woerter` → `WordTable` bleibt für Lehrer, wird aber nicht
  benutzt; bis 25.11.2026 eine Lektion
  „Sukun und Shadda“ – alte Datenbanken: `scripts/split-sukun-shadda.ts`, vor
  `pnpm db:seed`) →
  besondere Buchstaben (seit 01.12.2026 je Regel eine Lesetafel mit vier Wörtern und „Quiz“ der Tafel – Hamza, Tā marbūṭa, Alif maqṣūra, Lām-Alif –, danach das Lektions-Quiz). Die Buchstaben selbst lernt man in der Übersicht
  (`/buchstaben`, Antippen = Ton, ⓘ = Buchstabenseite). Alte Datenbanken
  stellt einmalig `scripts/restructure-level1.ts` um (siehe Befehle).
- Übungsart **„Lesetafel“** (`READING_GRID`, Spieler `reading-grid.tsx`): bis zu 60
  Karten (Buchstaben/Wörter) zum lauten Lesen wie in einem Lese-Heft; der Reihe nach
  oder gemischt (erste Mischung mit `seededRandom`, damit Server und Browser gleich
  zeichnen; `fixedOrder` = nur der Reihe nach, ohne beide Knöpfe – z. B. die
  Wort-Tafeln in „Die kurzen Vokale“; `hideQuiz` = ohne Knopf
  „Quiz“, z. B. die Lesetafel aller Buchstaben in „Die kurzen Vokale“), Umschrift einblendbar, „Selbst prüfen“ (Ergebnis bleibt im Browser). Schriftgröße je Tafel einheitlich (`allShort`: groß nur, wenn alle Karten höchstens zwei Buchstaben haben).
  Optional `parts`: das Wort zuerst getrennt (د ر ج → درج); die Teile müssen
  zusammen genau das Wort ergeben. `flipCards`: vorne nur der Text (keine
  Umschrift-Taste, kein Ton), Antippen dreht die Karte (hinten Umschrift +
  Abspielknopf; verdeckte Seite `inert`). `splitWords`: mehrere Wörter/Silben je
  Karte („بَ بِ بُ“ / „ba bi bu“ – gleich viele Wörter, `readingCardWords`), jede
  einzeln antippbar mit eigener Aufnahme – jede Silbe auf eigenem hellem
  Feld ohne Rahmen (`bg-surface`), ein Lautsprecher je Karte, Abspielen =
  Rand in `brand` (`SyllableButton`; Rahmen + Lautsprecher je Silbe war zu
  voll, ganz ohne Feld erkannte man die Knöpfe nicht) (auch Aussprache-Liste und
  Karteikarten je Silbe). Editor mit „Mehrere einfügen“
  (`Arabisch | Umschrift | Bedeutung | Teile | Markierung`). Farben: `colorVowels`
  (Tafel; rot = a, grün = i, blau = u inkl. Tanwīn, Tokens `vowel-a/i/u`) und
  `marks` (Karte; Nummern der Blöcke aus `letterClusters`, ab 0; Token `mark`,
  zusätzlich fett). Komponente `HighlightedArabic`. Gefärbt wird immer der
  **ganze Buchstabe** samt Zeichen – nur das Zeichen färben ignorieren Chromium
  und WebKit (getestet); Lām-Alif und „Allāh“ bleiben ein Block (Ligatur).
  Startdaten-Tafeln in `src/server/seed/arabic/reading-practice.ts` (Wort-Tafeln
  `shortVowelWordGrids` für „Die kurzen Vokale“, Tafel „Alphabet gemischt“) und `signs-practice.ts` (Level 2: Tanwīn, lange Vokale,
  Madda – angehängt per `withSignsPractice`; Markierungen werden
  ausgerechnet: `longVowelMarks`, `marksWithSign`) und `reading-rules.ts`
  (Lektion „Das Wort Allāh“ nach „Hamzat al-waṣl“,
  veröffentlicht – Beispiele aus Gebet/Alltag, kein Qur'an-Text; Umschrift wie
  im Satz gelesen, z. B. _bismi llāhi_); `reading-practice.test.ts` prüft, dass jede Tafel nur Zeichen
  nutzt, die bis zu ihrer Lektion eingeführt sind (`introducedBy`).
  „Stark betont“ (خ ص ض ط ظ غ ق, `heavyLetterIds` in `arabic-letters.ts`,
  `heavy` in `/api/v1/alphabet`): in der Übersicht als Wort + Merkfarbe.
  **Makhārij** („Wo entsteht der Laut?“ auf jeder Buchstabenseite, unter „So
  sprichst du ihn“): Querschnitt Kopf/Mund aus dem Artifact „Makhārij-Atlas“ –
  Daten je Buchstabe (Bereich, Stelle, Fachbegriff, Erklärung, Stellung) in
  `src/shared/makharij.ts` (auch `makhraj` in `/api/v1/alphabet`), Geometrie in
  `src/components/alphabet/makharij-geometry.ts` (Server, kein JS im Browser),
  Komponente `makharij-diagram.tsx`; Bewegung und Umschalter „Beschriftung“ nur
  per CSS (`.makharij-*` in `globals.css`, still bei „weniger Bewegung“,
  Beschriftung auf dem Handy aus); Farben Tokens `--anatomy-*`. ض: Hinweis, dass
  der Zungenrand seitlich liegt. Schematisch – von einem Lehrer prüfen lassen.
  Buchstabenseiten zusätzlich „So sprichst du ihn“, „Nicht verwechseln mit“,
  „Gut zu wissen“ (Daten in `src/shared/letter-details.ts`, `details` in
  `/api/v1/alphabet`; Arabisch im Text, markiert per `MixedText`). Eselsbrücken
  und Beispielwörter stehen nur im Entwurf `docs/buchstaben-infos-entwurf.md`.
  Inhalte aus den Lese-Heften des
  Nutzers in **Medina-Schreibweise** und mit eigenen Wortlisten.
- **Übungen mit Auswahl-Antworten** (Buchstaben erkennen, Harakat lesen): falsch
  Beantwortetes kommt am Ende noch einmal (gemischt, Antworten neu gemischt) – so
  lange, bis jede Frage einmal richtig war; das Ergebnis zählt den ersten
  Durchgang („Beim ersten Versuch: …“). Logik rein und getestet in
  `exercise-logic.ts` (`startRounds`/`recordAnswer`/`nextQuestion`), Hook
  `useRetryRounds` in `quiz-parts.tsx`. Buchstaben erkennen hat die Fragenart
  `MIXED` (genau die Hälfte zum Hören, zufällig verteilt). Optional `groups`
  (verwechselbare Buchstaben, z. B. س ص): die falschen Antworten kommen zuerst aus
  der Gruppe des gefragten Buchstabens; im Editor als Text „س ص | ت ط“. Harakat lesen:
  bei einfachen Silben sind die falschen Antworten zuerst derselbe Buchstabe mit
  den anderen Vokalen (`vowelSiblings`: „bi“ → „ba“, „bu“) – sonst ließe sich die
  Antwort am Buchstaben erraten. Lektions-Quizze
  (Bewertung auf dem Server) wiederholen nicht.
- **Fokus-Modus** (`src/components/focus/focus-frame.tsx`): Lektions-Quiz
  (Knopf „Quiz starten“), Auswahl-Übungen und das Quiz der Lesetafel: Solange
  sie laufen, bleibt die Seite (Kopfzeile, Pfad, Baum), aber in der Lektion
  steht nur noch dieses Quiz – Text, Tabellen, andere Übungen ausgeblendet
  (kein Nachschauen). Laufendes Quiz trägt `data-focus-active`, `<html>`
  `data-quiz-focus`; CSS-Regel in `globals.css` (`:has()`, `!important` wegen
  Utility-Ebene) blendet im `<article>` alles andere aus, außer `focus-keep`
  (Pfad, Kartentitel). Spieler melden sich mit `useFocusMode(aktiv, beenden)`;
  „Zurück zur Lektion“/Esc = zurück zum Start (abgegebenes Quiz-Ergebnis bleibt
  stehen). Erster Versuch als bildschirmfüllendes `<dialog>` gefiel nicht.
  In E2E-Tests vor Klicks außerhalb erst „Zurück zur Lektion“.
- Arabischen Text vor dem Speichern/Vergleichen normalisieren (`normalizeArabic`,
  `pronunciationKey` in `src/shared/harakat.ts`, Unicode NFC) – sonst unterscheiden
  sich gleich aussehende Silben.
- Silben einzeln hervorheben nur mit `joinableParts` (setzt ZWJ an den Grenzen),
  sonst zerreißen manche Browser die Verbindung der Buchstaben.

## Gestaltung (verbindlich)

- Stilrichtung „A · Warm und ruhig“: Sand, Smaragd, sparsam Gold, Sternornament.
- **Nur Design-Tokens verwenden** (`src/app/globals.css`): `bg-canvas`, `bg-surface`,
  `bg-surface-muted`, `border-line`, `text-ink`, `text-ink-muted`, `text-ink-subtle`,
  `text-brand`, `bg-brand-fill`/`text-on-brand-fill`, `bg-brand-soft`, `text-accent`,
  `text-danger` … – **keine** festen Tailwind-Farben (`zinc-*`, `emerald-*` …) und
  **keine** `dark:`-Klassen. Die Tokens schalten hell/dunkel selbst um. Ein späterer
  Stilwechsel = nur die Werte in `globals.css` ändern.
- Bausteine: `Button`/`buttonStyles()` (Varianten primary, secondary, ghost, danger),
  CSS-Klassen `card`, `card-link`, `field`, `eyebrow`, `page-title`, `section-title`,
  `link`; Icons über `<Icon name=…>` (eigener Satz in `src/components/ui/icon.tsx`),
  Ornamente in `src/components/ui/ornament.tsx`.
- **Logo** (vom Nutzer gewählt, Vorlage `docs/logo/quelle/rushda-logo-vorlage.jpg`):
  Kalligrafie-Zeichen + Schriftzug „Rushda“ (Literata als Pfade). Komponente
  `src/components/ui/logo.tsx` (`Logo` quer mit `size="header"|"hero"`, `LogoMark`,
  `LogoWordmark`) – Buchstaben in `ink`, Rautenpunkte in `brand`, folgt so jedem
  Farbschema. Pfaddaten in `logo-paths.ts` (erzeugt, nicht von Hand ändern).
  Startseite (`size="hero"`): Zeichen | senkrechte Trennlinie | „Rushda“ als
  echter Text in der Schrift des normalen Textes (Geist bzw. Inter je nach Schema).
  Kopfzeile weiter mit dem gezeichneten Schriftzug.
  Kopfzeile und Startseite nutzen es; Icons in `src/app/` (`favicon.ico`,
  `icon.svg`, `apple-icon.png`, `opengraph-image.png`, `manifest.ts` mit
  `public/icons/`), `metadataBase` aus `BETTER_AUTH_URL`. Logo-Paket mit allen
  Fassungen, Farben, App-Icons und Regeln: `docs/logo/` (`LIESMICH.md`).
- Schriften: Geist (Text), Literata (Überschriften, `font-display`; setzt Umschriften
  wie ā, ḥ, ʿ korrekt – Fraunces tut das nicht), Noto Naskh Arabic (Arabisch).
- Dunkelmodus: automatisch nach System, Umschalter in der Kopfzeile (`data-theme`).
- **Farbschemata** (Test): „Sand“ (Standard, die Werte oben in `globals.css` – nicht
  verändern) und „Nacht“ (Werte vom Vorbild rahmaniyyah.com übernommen: Seite
  `#0f1829`, Kopfzeile `#080e18`, Karten `#1f4451` mit türkisem 15-%-Rand, Akzent
  `#6ec1d6`, Radius 12 px, Schrift **Inter** (über `next/font`, nur im Schema benutzt);
  weiße Knöpfe (10 px Radius, halbfett), Labels weiß 70 %, aktiver Menüpunkt türkis
  unterstrichen (`aria-current` aus `nav-links.tsx`); blasses, nahtloses Kalligrafie-Muster „رُشْدَا“ als `.watermark`
  (Hintergrundbild `public/patterns/rushda.svg`, riesig skaliert, 4,5 % Deckkraft,
  über die ganze Seitenhöhe) – wie das Muster des Vorbilds, aber selbst gezeichnet:
  Breitfeder-Simulation in `scripts/calligraphy/` (`qalam.ts` zieht eine 45°-Feder
  entlang von Bézier-Kurven, `rushda.ts` = Komposition, `generate-pattern.ts` =
  Kachel mit `<use>`-Verweisen). Nach Änderungen: `pnpm calligraphy:pattern` – wie das Hintergrundbild
  des Vorbilds, aber aus eigenem Text). Block `[data-palette="nacht"]`
  weiter unten – ein Satz Werte für hell und dunkel. Schema-Schrift über
  `--display-family` (`font-display` zeigt darauf). Haken-Klassen ohne eigene Optik
  in Sand: `btn`/`btn-secondary` (in `buttonStyles`), `site-header`, `hero`, `card-media`.
  Umschalter in der Kopfzeile: alle Test-Design-Knöpfe (Nacht, A–D,
  4–7) hinter dem Knopf „Test-Designs“ (`design-menu.tsx`, klappt auf) – direkt
  wären sie zu breit. Menüpunkte und Konto erst ab `xl` (1280 px), darunter im
  ☰-Menü; Profil nur als Symbol (Name als Tooltip) – sonst passt ein Admin mit
  sechs Menüpunkten nicht in die 1152 px, gespeichert wie hell/dunkel
  (`localStorage` „palette“, gesetzt vom `themeInitScript` vor dem Zeichnen).
  Kontraste ≥ 4,5 : 1 geprüft. Screenshots: `SCREENSHOT_PALETTE=nacht` vor
  `scripts/screenshots.ts`.
- **Designs A–D** (Test, Knöpfe „A B C D“ unter „Test-Designs“, `DesignToggles`):
  die vier Farbkonzepte aus der Vorlage des Nutzers („Rushda – 4 ausgewählte
  Farbkonzepte“, HTML): A `dunkelgruen` (Hintergrund `#07392F`, Karten `#123F35`,
  Schrift `#F3F2E8`, Akzent `#C2BEB0`), B `petrol-mint` (`#063D41`/`#124F4F`/
  `#F4FFF9`/`#A2DFCA`), C `perlgrau` (hell: `#ECEFEB`/`#FAFCFA`; Schrift/Akzent seit
  28.11.2026 im Grün von Design 4 `#023530`/`#234F4B` statt Petrol, Kopf-
  und Fußzeile grün gefüllt mit weißer Schrift und hellen Knöpfen; Schrift wie Design 4: Inter, fette Überschriften; Karten und Lichtschein leicht grün getönt `#E4EBE8`/`#CCD5D1`), D `anthrazit` (`#151B1A`/`#242D28`/`#F4F7F2`/`#88C9A5`). Je eine
  Fassung: 1. Klick = an, 2. Klick = Sand. Kopf- und Fußzeile hell wie in der
  Vorlage (`#E5E3D5`/`#E7F2EA`/`#F5F5F2`/`#E8ECE4` mit dunkler Schrift).
  Akzent = `--brand`/`--accent`/`--mark` (Labels, Haken, Fortschritt, Knöpfe),
  Details genau wie in der Datei (eigener Block am Ende der Test-Design-Regeln
  in `globals.css`): Karten gleichmäßig in `--card-fill` zu 74 % (kein
  Verlauf), 1-px-Rand Akzent zu 75 %, Kartentext Schrift zu 88 %, „Wähle
  deinen Weg“/„Wähle dein Level“ (`choose-label`) in Akzentfarbe, arabisches
  Deko-Wort Akzent zu 45 %, Lichtschein `--hero-glow` (bg2) oben auf der
  Startseite (Haken-Klasse `path-hero`; `ellipse closest-side`, läuft zu allen
  Rändern aus – wie in der Vorlage oben angesetzt gab es eine harte Kante). Übrige Tokens aus den
  Vorlagenfarben gemischt, Kontraste per Skript geprüft (keine Vorlagenfarbe
  musste verschoben werden). Ersetzen die früheren Designs 1–3 und Braun/Beige.
- **Design AH1–AH5** (Test, Knöpfe „AH1“–„AH5“ hinter D, je eine Fassung wie A–D; `ah`, `ah2`–`ah5`, Regeln mit `[data-palette^="ah"]`): Farben
  aus einer Bildvorlage des Nutzers – Hintergrund creme `#F8F4EA`, Karten deckend wie der Buchumschlag (Verlauf `#FBF1D6` → `#F8EBC4`, Rand im
  Blau der Ornament-Bordüre `#2C4F8F` zu 55 %, weicher Schatten; Bereichs- und
  Level-Karten zusätzlich mit feiner goldener Innenlinie – eigener Block nach den A–D-Regeln), Gold `#8A611D` für Überschriften,
  Labels und Knöpfe (Vorlage `#B5852F`, abgedunkelt bis 4,5 : 1), Schrift
  dunkelgrün-schwarz `#1C2A24`, Rot des Buchtitels `#A3262A` als `--mark`.
  Schrift wie Design 4 (Inter, fette Überschriften). Teil der
  A–D-Regeln in `globals.css`.
  AH2–AH5 ändern nur die großen Karten (Bereiche, Level; übrige Karten wie AH1):
  AH2 Ornament-Bordüre (gestreifter blauer 7-px-Rand), AH3 Pergament (hell,
  mittig, Linie mit Raute unter dem Titel per `.card-title::after`), AH4
  Goldrahmen (doppelte Linie, kein Füllton), AH5 blauer Buchrücken (Label
  `.card-label` als blaues Band, Level-Karten mit 12-px-Kopfrand). Vorschau:
  `docs/vorschau/karten-varianten-ah.html`.
- **Designs 4–7**: 1. Klick = dunkler Hintergrund, 2. Klick = umgekehrt
  (`…-hell`), 3. Klick = Sand (6/7: zuerst hell). Karten nicht gefüllt, sondern
  wie bei „Nacht“: Verlauf von leicht getönt in den Hintergrund, dazu ein
  2-px-Rand (`--card-line`). **Kopf- und Fußzeile** (Klasse `site-footer`) in
  der Farbe der anderen Fassung gefüllt, Deko-Schrift in den Karten kräftiger.
  Kalligrafie als CSS-`mask` (Muster weiß gezeichnet) in `--watermark-ink`.
  **Design 4** (`vier`/`vier-hell`, Vorlage Spendenkarte): Grün `#023530`,
  Gold-Beige `#AF9469` (Knöpfe, Labels, Kartenränder), weiße Schrift; hell =
  Seiten-Beige `#F0E8DC` mit grüner Schrift und grünen Knöpfen. **Design 5**
  (`fuenf`/`fuenf-hell`, Farbtafel): vier Türkistöne – Hintergrund `#125B62`,
  Karten-Verlauf aus `#01647B`, Knöpfe/Ränder `#0395BA`, hell `#EBF7F9` mit
  Rändern `#1E8895`. Bei 4/5 ist die dritte Farbe `--brand`/`--card-line` (und
  `--mark`). Design 4: Regler `--bar-darken` in `globals.css` für dunklere Kopf-/Fußzeile –
  In `vier` (dunkel) die Labels in `.path-card`/`.level-card` und „Wähle dein Level“
  (Haken-Klasse `choose-label`) weiß (eigener
  Block in `globals.css`, löschen = wieder Gold; weiße Ränder ausprobiert und
  zurückgenommen). Regler ist
  zurückgenommen (0 %; ausprobiert: `vier` 10 %, `vier-hell` 30 %; in `vier` senkt
  mehr als 10 % Gold unter 4,5 : 1). Karten in Design 4 einfarbig in `--media-from` (kein Verlauf), Ränder
  1 px im Ton der Kalligrafie
  (`--watermark-ink`, dunkel 30 %, hell 35 %, Darüberfahren 55/60 % – eigener Block
  in `globals.css`, löschen = wieder Verlauf und 2 px Gold; bewusst unter 3 : 1, fein gewünscht).
  Design 4 nutzt die Schrift von „Nacht“ (**Inter**, fette Überschriften –
  dieselben Regeln mit `:is([data-palette="nacht"], [data-palette^="vier"])`).
  Werte erzeugt ein Skript mit Kontrastprüfung (Labels/Ränder werden so weit
  aufgehellt bzw. abgedunkelt, bis sie 4,5 : 1 bzw. 3 : 1 erreichen).
  Die Knöpfe lesen beim Klick den Stand vom `<html>`-Element (`livePalette`),
  sonst bliebe ein schneller Doppelklick beim dunklen Design hängen. Die Gestaltungs-
  Regeln (Verläufe, Kalligrafie per `mask`, Ränder) gelten per
  `[data-palette]:not([data-palette="nacht"])` für alle Test-Schemata außer
  Nacht. Kontraste wie oben geprüft.
- **Design 6** (`sechs`/`sechs-dunkel`, Knopf „6“): nur Schwarz, Weiß und Grau,
  Schriften wie Sand. Ausnahme bei der Klick-Reihenfolge: 1. Klick = hell
  (Hintergrund `#f5f5f5`, Karten weiß mit grauem Rand `#8a8a8a`, Schrift und
  Knöpfe schwarz, Kopf- und Fußzeile schwarz `#0a0a0a`, Kalligrafie grau
  `#7a7a7a` mit 9 %), 2. Klick = umgekehrt (Hintergrund `#0e0e0e`, helle Kopf-/
  Fußzeile), 3. Klick = Sand. Vokal-Farben und Fehler-Rot bleiben farbig.
  Kontraste geprüft (≥ 4,5 : 1 Text, ≥ 3 : 1 Ränder).
- **Design 7** (`sieben`/`sieben-dunkel`, Knopf „7“): wie Design 6, dazu zwei
  Akzentfarben – **Smaragd** als `--brand`/`--brand-fill` (Haken im Inhaltsbaum,
  Fortschrittsbalken, Knöpfe, Lektionsnummern; hell `#0b6b4c`, dunkel `#6fd6ae`)
  und **Gold** als `--mark` (stark betonte Buchstaben und ihr Legendenpunkt;
  hell `#8a5a00`, dunkel `#efc062`). Klick-Reihenfolge wie 6 (zuerst hell). Schrift wie Design 4
  (**Inter**, fette Überschriften – in denselben Regeln wie „Nacht“/4).
  Kontraste geprüft (Text ≥ 4,5 : 1, Balken/Punkte ≥ 3 : 1).
- „Wie Papier“: Klasse `paper` (Beiträge, Vorschau im Beitrags-Editor). Der
  Lektionstext steht auf Wunsch des Nutzers auf **einem** umrandeten Blatt ohne das
  schräge zweite Blatt (`paper paper-single`; Doppelblatt zurück: nur `paper`); PDF-Dateien zeigt
  `src/components/pdf/pdf-viewer.tsx` mit **pdf.js** (`pdfjs-dist`) als Blätter
  (Token `paper` bleibt auch im Dunkelmodus weiß). pdf.js wird erst bei Bedarf im
  Browser geladen, Seiten werden erst beim Hineinscrollen gezeichnet. Der Bucket
  muss dafür GET mit `Range`-Header per CORS erlauben (`pnpm storage:setup`).
- Ein absolut positioniertes Muster (`StarPattern`) liegt über nicht positionierten
  Geschwistern → Inhalt daneben braucht `relative`.
- Tailwind sucht Klassennamen **nur in `src/`** (`@import "tailwindcss" source("../")`
  in `globals.css`). Klassen also nur in Dateien unter `src/` verwenden. Ohne diese
  Grenze las Tailwind Binärdateien aus Test-/Build-Ordnern und erzeugte kaputtes CSS.
- Theme-Skript: `ThemeInitScript` (`theme-toggle.tsx`) – echtes `<script>` im
  Server-HTML; baut React eine Seite erst im Browser (z. B. 404), setzt
  `useLayoutEffect` das Theme. **Nicht** `next/script` mit `beforeInteractive`:
  Ein Inline-Skript läuft damit im App Router erst nach Next.js (Seite blitzt hell auf).
- `getPageUser` liest die Sitzung aus `cookies()` (nicht nur `headers()`): Setzt
  eine Server Action ein neues Sitzungs-Cookie, kennt der anschließende
  Neuaufbau der Seite sonst nur das alte.
- **Level-Seite umschaltbar** (`src/components/course/layout.ts`,
  `coursePageLayout`): `"cards"` (aktuell) = Fortschrittskasten, darunter jede
  Lektion als eigene Karte („Lektion 1“, Titel, Kurzbeschreibung; `lesson-cards.tsx`),
  **kein** Baum auf der Level-Seite (`CourseShell showTree={false}`) und die
  Buchstaben-Übersicht (`alphabet-section.tsx`) in **Lektion 1 von Level 1** (mit
  Sprungmarke „Buchstaben“; über den Kacheln eine Legende: Punkt in `mark` =
  „Dunkle Buchstaben – stark betont“ mit den sieben Buchstaben, Punkt in `ink` =
  „Helle Buchstaben – alle anderen“). `"list"` = frühere Ansicht (Liste in einem Kasten,
  `lesson-list.tsx`, Baum rechts, Buchstaben auf der Level-Seite) – zurück nur
  durch Ändern dieses einen Wertes. Kurzbeschreibungen der Startdaten in
  `src/server/seed/lesson-summaries.ts` (Seed füllt nur leere Felder).
- **Inhaltsbaum** (`src/components/course-tree/`, Service `getSectionTree` in
  `catalog.ts`, `GET /api/v1/sections/<bereich>/tree`): Kurs- und Lektionsseiten
  stehen in `CourseShell` (Baum im Karten-Layout nur auf Lektionsseiten) – rechts ein Baum Bereich → Kurse (aufklappbar,
  `<details>`) → Lektionen (Nummer immer sichtbar, abgeschlossen = Haken links
  daneben). Sprungmarken unter der offenen Lektion (Text, Dateien, Übungen, Quiz,
  Notiz) auf Wunsch des Nutzers ausgeblendet – zurück: `showLessonParts` in
  `course-tree.tsx`. Gleiche Sichtbarkeit wie überall. Auf dem Handy zugeklappt
  hinter „Inhalt“. Bewusst in der Seite statt in einem `layout.tsx`: Layouts werden
  beim Weiterklicken nicht neu geladen, Häkchen wären sonst veraltet. In E2E-Tests
  Links im Inhalt über die Region „Lektionen“ bzw. `article` eingrenzen (der Baum
  enthält dieselben Titel).
- **Startseite**: oben für alle `PathPicker` (`src/components/home/path-picker.tsx`,
  wie „Choose your path“ beim Vorbild): Logo groß (`Logo size="hero"`), „Wähle
  deinen Weg“, die Bereiche als hohe Karten (Region „Was möchtest du lernen?“, Anker
  `#bereiche`; großer arabischer Titel als Deko im Textfluss – überdeckt nie Text);
  Besucher zusätzlich „Kostenlos starten“, darunter Lern-Feed und Buchstaben-Teaser.
  Auf der Startseite stehen genau die drei Bereiche Arabisch, Wissen – ʿIlm und
  Exklusive Inhalte (Wunsch des Nutzers); bei Arabisch statt der Kurszahl
  „Lesen · Verstehen“. Bereichsseiten mit Unterbereichen zeigen deren Karten
  (Region „Unterbereiche“, „Wähle deinen Weg“), Zurück-Link zum übergeordneten
  Bereich. In der Verwaltung: Feld „Gehört zu (optional)“ im Bereichs-Formular.
  **Bereichsseite** (`/bereiche/<bereich>`, wie „Choose your level“ beim Vorbild):
  „← Alle Bereiche“, großer Titel, „Wähle dein Level“; **die Kurse sind die Level**
  (Level-Nummer = Position in der Kursreihenfolge der Verwaltung), Karten
  `level-card` mit Level, Titel, Lektionszahl, ↗-Knopf, Deko-Ziffer im Textfluss.
  Angemeldete darunter ein **Dashboard** (`src/components/dashboard/dashboard.tsx`):
  „Willkommen zurück, Vorname“, Kacheln der angefangenen Kurse (Region
  „Weiterlernen“), Karten „Heute“ (Tagesziel + Karteikarten-Zahlen aus
  `getReviewCounts` – ohne Aussprache-URLs zu signieren) und „Dein nächster Schritt“,
  rechts „Neu von den Lehrern“ und „Schnellzugriff“.
- **Kein `loading.tsx`** auf Seiten, die `notFound()` aufrufen können: Mit einer
  Ladeanzeige wird die Antwort sofort mit Status 200 gestreamt, ein späteres
  „gibt es nicht“ wird dann zum „Soft 404“ (E2E-Tests prüfen echte 404).

## Vorbereitung auf eine spätere Handy-App

Später soll es wahrscheinlich eine Handy-App (iOS/Android) geben. Sie wird jetzt
**noch nicht** gebaut, aber die Architektur muss sie von Anfang an ermöglichen:

- **Geschäftslogik in einer eigenen Schicht** (z. B. `src/server/services/`): Rechte
  prüfen, Inhalte laden, Uploads vorbereiten, Fortschritt speichern. Server Actions
  und API-Routen sind nur dünne Hüllen, die diese Funktionen aufrufen. Keine Logik
  direkt in React-Komponenten oder Server Actions.
- **Versionierte HTTP-API** unter `/api/v1/...` (JSON) für alles, was eine App
  brauchen würde: Bereiche, Kurse, Lektionen, Materialien (signierte URLs),
  Lernfortschritt, Quizze. Ein- und Ausgaben mit zod-Schemas beschreiben.
- **Anmeldung muss auch ohne Browser-Cookies funktionieren können**: Better Auth so
  einrichten, dass später Token-basierte Anmeldung (Bearer-Token) möglich ist.
- **zod-Schemas und gemeinsame Typen** in einem eigenen Ordner (z. B. `src/shared/`),
  damit eine App sie später wiederverwenden kann.
- Keine Funktion darf voraussetzen, dass der Aufrufer ein Browser ist.

## Code-Konventionen

- Bezeichner im Code auf **Englisch**, Texte in der Oberfläche auf **Deutsch**.
- Jede Service-Funktion: zuerst Nutzer/Session bekommen, dann Rolle prüfen, dann
  Eingaben mit zod validieren, dann erst Datenbank/Speicher anfassen. Server Actions
  und API-Routen rufen nur Service-Funktionen auf.
- Rechteprüfungen in wiederverwendbaren Funktionen bündeln
  (z. B. `requireRole`, `canEditCourse`), nicht überall neu schreiben.
- Geheimnisse (Passwörter, Keys) nur in `.env`, nie im Code. `.env.example` pflegen.
- Datenbankänderungen nur über Drizzle-Migrationen. **Nie** eine Migration schreiben,
  die Daten löscht, ohne vorher ausdrücklich zu fragen.
- Für Rechteprüfungen und Upload-Validierung immer Tests schreiben.

## Arbeitsweise

- **Erst planen, dann coden.** Bei jeder neuen Aufgabe zuerst einen kurzen Plan
  vorlegen (welche Dateien, welche Schritte) und auf Freigabe warten.
- **Kleine Schritte.** Eine Aufgabe = ein überschaubarer Teil einer Roadmap-Phase.
  Nach jedem funktionierenden Schritt sagen, dass jetzt ein guter Zeitpunkt für
  `git commit` ist, und eine Commit-Nachricht vorschlagen.
- **Erklären.** Der Entwickler ist Informatik-Student und will verstehen, nicht nur
  Code bekommen: Bei neuen Konzepten, Befehlen oder Architekturentscheidungen kurz
  erklären, was passiert, warum es nötig ist und wo man es in der offiziellen Doku
  nachlesen kann. Bei Befehlen dazusagen, wo sie auszuführen sind (Projektordner,
  Docker-Container, Server).
- Wenn etwas unklar ist: nachfragen statt raten.
- Nichts löschen (Dateien, Daten, Branches), ohne vorher zu fragen.

## Projektstruktur

- `src/app/` – Seiten und Layouts (Next.js App Router); `src/app/api/v1/` – JSON-API
  (nur dünne Hüllen um Services)
- `src/server/services/` – Geschäftslogik; `src/server/db/` – Drizzle (Verbindung,
  `schema.ts`); `src/server/env.ts` – geprüfte Umgebungsvariablen. Alles unter
  `src/server/` beginnt mit `import "server-only"`.
- `src/server/storage/` – S3-Zugriff (signierte URLs – zwischengespeichert in
  `url-cache.ts`: 2 h gültig, nach spätestens 1 h neu signiert –, Bucket-Einrichtung);
  `src/server/uploads/` – Upload-Ticket und Erkennung des echten Dateityps (Magic Bytes);
  `src/shared/upload-config.ts` – erlaubte Typen und Größen (zentral)
- `src/shared/` – zod-Schemas und Typen, die auch eine spätere App nutzen kann;
  `arabic-letters.ts` (28 Buchstaben, Formen), `harakat.ts` (Harakat, Normalisierung),
  `exercise-logic.ts` (Fragen erzeugen – reine Funktionen, getestet)
- `src/shared/quiz-logic.ts` – Bewertung, Quiz-Statistik, Kursfortschritt (rein, getestet)
- `src/components/progress/`, `src/components/quiz/` – Fortschritt und Quiz-Spieler;
  `src/components/harakat-keys.tsx` – Harakat-Tastatur für alle Editoren
- `src/components/feed/` – Beitragskarte, Hilfreich/Merken/Folgen, „Mehr laden“;
  Feed-Logik in `src/server/services/feed.ts` (Cursor-Paginierung), Verfasser-Seite
  in `posts.ts`, Kanäle in `teacher-profiles.ts`
- `src/components/notes/` – Notiz-Editor unter Lektionen (Logik: `services/notes.ts`);
  Profil-Formulare für Passwort/Konto in `src/app/profil/` (Logik: `services/account.ts`)
- `src/components/community/` – Kommentar-Faden, Melden, Frage der Woche;
  Logik in `comments.ts`, `reports.ts`, `notifications.ts` (`src/server/services/`)
- `src/components/audio/` – gemeinsamer Abspieler (immer nur ein Ton) und
  `AudioButton`; `src/components/exercises/` – die Übungs-Spieler
- `drizzle/` – erzeugte Migrationen (nicht von Hand ändern, außer `--custom`-Migrationen)
- `docker-compose.yml`, `docker/` – lokale Dienste (Postgres 18, Garage)
- `AGENTS.md` wird von `next dev` verwaltet und muss bleiben – sonst schreibt Next.js
  seinen Block in diese `CLAUDE.md`. Vor Next.js-Code die Doku in
  `node_modules/next/dist/docs/` lesen (Next.js 16).

## Befehle

Alle Befehle im Projektordner ausführen.

Erstes Einrichten:

- Kurzweg: `pnpm dev:setup` (nach `pnpm install`) erledigt alle folgenden Schritte außer
  `admin:create` automatisch (`scripts/dev-setup.ts`, mehrfach ausführbar).
- `corepack enable pnpm` – pnpm in der Version aus `package.json` aktivieren (Node ≥ 24)
- `pnpm install` – Abhängigkeiten installieren
- `.env.example` nach `.env` kopieren und Werte setzen
- `docker compose up -d` – Postgres und Garage starten (Docker Desktop muss laufen)
- `pnpm db:migrate` – Migrationen anwenden
- `pnpm storage:setup` – Speicher-Bucket einrichten (CORS für Browser-Uploads und
  den PDF-Betrachter aus `S3_CORS_ORIGINS`, Ablaufregel für abgebrochene Uploads
  unter `pending/`). Nach Änderungen an `src/server/storage/setup.ts` erneut ausführen.
- `pnpm admin:create` – ersten ADMIN anlegen bzw. bestehendes Konto zum ADMIN machen
  (fragt E-Mail, Name, Passwort interaktiv ab)
- `pnpm dev:accounts` – feste Testkonten für die lokale Entwicklung anlegen (je ein
  ADMIN, TEACHER, STUDENT; Zugangsdaten in `scripts/dev-accounts.ts`) und drei
  Beispiel-Beiträge des Lehrers im Lern-Feed (plus eine „Frage der Woche“). Nie in Produktion.
- `pnpm db:seed` – Startdaten anlegen (`src/server/seed/data.ts`), drei oberste Bereiche:
  „Arabisch“ (`arabisch`) mit den Unterbereichen „Lesen“ (Slug weiterhin
  `arabisch-lesen`; drei Kurse: Alphabet, Lesen mit allen Zeichen, Vom Wort zum Vers –
  Inhalte in `src/server/seed/arabic/`) und „Verstehen“ (`arabisch-verstehen`, noch
  leer), „Wissen – ʿIlm“ (`wissen`, Levels „Fiqh“ und „Aqida“ mit Beispiel-Lektionen) und „Exklusive
  Inhalte“ (`exklusive-inhalte`, noch leer → „Bald verfügbar“). Mehrfach
  ausführbar, überschreibt nichts (Übungen am Titel erkannt, Quiz nur, wenn die Lektion
  noch keins hat). Zwei Ausnahmen: Kommen in einem bestehenden Kurs neue Lektionen dazu,
  wird die Reihenfolge der Startdaten-Lektionen einmal übernommen; steht bei einer
  Lektion noch ein alter, unveränderter Starttext (`previousContent`), wird er durch die
  neue Fassung ersetzt.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/restructure-level1.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken: löscht die früheren 7 Buchstaben-
  Lektionen von Level 1 (samt Übungen, Quiz, Fortschritt; Aufnahmen bleiben) und
  ruft danach die Startdaten auf. Ohne `--ausfuehren` zeigt es nur an. Nie in
  Produktion nötig.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/restructure-sections.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken: „Arabisch lesen“ → „Arabisch“, Fiqh und
  Aqida werden Levels in „Wissen – ʿIlm“ (Beiträge ziehen mit), legt „Exklusive
  Inhalte“ an, **löscht** den Bereich „Test“ (samt Dateien) und das leere Level
  „test“ in Aqida. Ohne `--ausfuehren` zeigt es nur an. In der Entwicklungs-DB am
  22.11.2026 ausgeführt. Nie in Produktion nötig.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/arabic-subsections.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken (nach `restructure-sections.ts`): legt
  „Arabisch“ und „Verstehen“ an, `arabisch-lesen` heißt „Lesen“ und hängt unter
  „Arabisch“. Löscht nichts. In der Entwicklungs-DB am 22.11.2026 ausgeführt.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/lesson3-tasks.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken: **löscht** die alten Übungen von
  „Aufgaben zu den Buchstaben“ und legt die neuen (4 × 7 + alle 28) an.
  In der Entwicklungs-DB am 22.11.2026 ausgeführt.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/merge-harakat-lessons.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken: „Die Harakat an den Buchstaben“ geht
  in „Die kurzen Vokale“ auf (Übungen, Karten, Dateien, Beiträge, Notizen ziehen
  um; Quiz, Titel, Lernziel nur, wenn unverändert) und wird danach **gelöscht**
  (Fortschritt/Quiz-Ergebnisse dazu mit). Ohne `--ausfuehren` zeigt es nur an.
  In der Entwicklungs-DB am 25.11.2026 ausgeführt.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/merge-lesson7.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken, **vor** `pnpm db:seed`: die vier
  Wort-Tafeln von „Lesetraining: kurze Vokale“ ziehen nach „Die kurzen Vokale“;
  **löscht** dort die zwei Wort-Übungen und danach die Lektion samt „Silben
  gemischt“. Ohne `--ausfuehren` zeigt es nur an. In der Entwicklungs-DB am
  28.11.2026 ausgeführt. (`scripts/lesson7-order.ts` ist damit überholt.)
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/split-sukun-shadda.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken, **vor** `pnpm db:seed`: „Sukun und
  Shadda“ wird „Das Sukūn“ (Slug `sukun`, Fortschritt bleibt), der Seed legt „Die
  Shadda“ an; **löscht** die dann doppelte Übung „Wörter mit Shadda“ in der
  Sukūn-Lektion. Ohne `--ausfuehren` zeigt es nur an. In der Entwicklungs-DB am
  25.11.2026 ausgeführt.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/lesson6-one-exercise.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken: **löscht** die fünf alten Hör-Übungen
  von „Ähnliche Laute unterscheiden“, der Seed legt die neue mit Gruppen an.
  In der Entwicklungs-DB am 26.11.2026 ausgeführt.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/remove-level2-3-lessons.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken: **löscht** die sieben gestrichenen
  Lektionen von Level 2/3 samt Übungen, Quiz, Fortschritt und Notizen (bricht
  ab, wenn eine davon Dateien hat; Aufnahmen bleiben). Ohne `--ausfuehren`
  zeigt es nur an. In der Entwicklungs-DB am 28.11.2026 ausgeführt.
- `pnpm exec tsx --conditions=react-server --env-file=.env scripts/lesson5-one-harakat-task.ts [--ausfuehren]`
  – einmalig für ältere lokale Datenbanken: **löscht** in „Die kurzen Vokale“ die
  vier Aufgaben „Vokale: ا ب ت ث“ …, der Seed legt „Harakat lesen: alle Buchstaben“
  an (an 2. Stelle). Ohne `--ausfuehren` zeigt es nur an. In der Entwicklungs-DB am
  01.12.2026 ausgeführt.
- `pnpm calligraphy:pattern` – Hintergrundmuster „رُشْدَا“ neu erzeugen
  (`public/patterns/rushda.svg`, aus `scripts/calligraphy/`).
- Logo neu erzeugen (Python aus Anaconda; PNGs über den Skill `logo-design`):
  `python docs/logo/scripts/trace_logo.py …` → `build_kit.py` → `build_icons.py` →
  `export_react.py` (Reihenfolge und Aufrufe in `docs/logo/LIESMICH.md`); danach die
  Dateien aus `docs/logo/web/` nach `src/app/` bzw. `public/icons/` kopieren.
- `pnpm dev:audio` – Platzhalter-Töne (Pieptöne, keine Aussprache!) für alle Texte
  ohne Aufnahme anlegen, damit man Abspielknöpfe lokal ausprobieren kann; in der
  Verwaltung als „Platzhalter-Ton“ markiert. Entfernen: `pnpm dev:audio --entfernen`.
  Nie in Produktion.
- `pnpm audio:tts` – Aussprache der Buchstaben-Übersicht (28 Namen + 84 Silben) per
  **ElevenLabs** (`ELEVENLABS_API_KEY` in `.env`; Stimme „Omar“, Modell `eleven_v3`).
  Silben als Reihe „بَ ، بِ ، بُ“ erzeugt und an den Pausen geschnitten (einzelne
  Silben spricht das Modell unzuverlässig); jede Aufnahme prüft die Spracherkennung
  (Scribe) – nur Bestandenes wird eingefügt, Platzhalter ersetzt, echte Aufnahmen nie.
  Zwischenordner `.tts-cache/` (gitignored) → nichts wird doppelt bezahlt.
  `--nur-erzeugen` fügt nichts ein; `--freigeben=ك,ز` fügt angehörte, aber von
  der Spracherkennung nicht bestätigte Aufnahmen ein (Freigabe bleibt im Cache). Kehl-/stark betonte Laute (ع ح ص ض ط ظ ق ث)
  fallen meist durch → von einem Lehrer aufnehmen. Nie in Produktion.

Entwicklung:

- `pnpm dev` – Entwicklungsserver auf http://localhost:3000
  (Health-Check: http://localhost:3000/api/v1/health)
- `pnpm build` / `pnpm start` – Produktions-Build erstellen / starten
- `pnpm preview` – Build + Start in einem: so schnell, wie die Seite live sein wird
  (`pnpm dev` übersetzt Seiten beim ersten Aufruf und ist deutlich langsamer;
  vorher `pnpm dev` beenden, beide nutzen Port 3000)
- `pnpm exec tsx scripts/screenshots.ts <URL> <Ordner> <Pfade…>` – Screenshots hell/
  dunkel, Desktop/Handy zum Prüfen der Gestaltung (optional angemeldet über
  `SCREENSHOT_EMAIL`/`SCREENSHOT_PASSWORD`)

Qualität:

- `pnpm test` – Vitest einmal ausführen; `pnpm test:watch` – bei Änderungen neu
- `pnpm test:e2e` – Playwright-Tests in `e2e/`. Setzt vorher die eigene
  Test-Datenbank `<DB-Name>_e2e` komplett neu auf (`scripts/e2e-setup.ts`: Migrationen,
  Startdaten, Testkonten aus `e2e/accounts.ts`), erstellt einen **Produktions-Build**
  (Ordner `.next-e2e`) und startet ihn auf Port 3100 – bewusst nicht `next dev`:
  Der kompiliert Seiten erst beim ersten Aufruf, mit kaltem Cache brachen dadurch
  einzelne Navigationen ab. Testdateien liegen im Speicher unter
  `e2e/` und werden vorher gelöscht. Die Entwicklungsdatenbank wird nicht
  angefasst. Docker muss laufen. Bericht: `pnpm exec playwright show-report`.
  Drei Projekte: `chromium` (alles), `pixel-7` und `iphone-13` (nur `*mobile.spec.ts`,
  ändern höchstens Daten frisch registrierter Konten). Für `iphone-13` einmalig `pnpm exec playwright install webkit`.
  Das Setup legt Test-Töne für alle Aussprache-Texte an – außer denen in
  `e2eMissingPronunciations` (`e2e/accounts.ts`), deren Upload getestet wird.
- `pnpm lint` – ESLint
- `pnpm typecheck` – TypeScript-Prüfung
- `pnpm format` / `pnpm format:check` – Prettier anwenden / nur prüfen

Datenbank:

- `pnpm db:generate` – nach Änderungen an `schema.ts` eine Migration erzeugen
- `pnpm db:migrate` – ausstehende Migrationen anwenden
- `pnpm db:studio` – Tabellen im Browser ansehen

Docker:

- `docker compose up -d` / `docker compose stop` – Dienste starten / anhalten
- `docker compose ps` – Status (sollte „healthy“ zeigen)
- `docker compose logs -f garage` – Logs eines Dienstes verfolgen
- `docker compose down -v` – **löscht** alle lokalen Daten (Volumes) – nur nach Rückfrage
