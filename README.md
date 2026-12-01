# Rushda – islamische Lernplattform

Lernplattform mit den Bereichen Arabisch (Lesen lernen: Buchstaben, Harakat,
Lesetafeln mit Aussprache), Wissen – ʿIlm und Exklusive Inhalte.
Next.js, PostgreSQL, Better Auth, S3-Speicher (Garage), Tailwind.

## Auf einem neuen Rechner starten

**Voraussetzungen:** [Node.js 24 oder neuer](https://nodejs.org),
[Docker Desktop](https://www.docker.com/products/docker-desktop/) (installiert
und **gestartet**) und Git.

Im Projektordner:

```bash
corepack enable pnpm
pnpm install
pnpm dev:setup
pnpm dev
```

Dann <http://localhost:3000> öffnen. Die Testkonten (Admin, Lehrer, Student)
stehen in `scripts/dev-accounts.ts`.

`pnpm dev:setup` erledigt alles Übrige automatisch: legt die `.env` mit
gültigen Zufallswerten an (keine Datei von jemand anderem nötig), sucht freie
Ports, startet Postgres und Garage in Docker, legt Tabellen, Speicher,
Startdaten, Testkonten und Platzhalter-Töne an. Mehrfach ausführbar.

Neuen Stand holen: `git pull`, danach `pnpm install` und `pnpm dev:setup`.

**Für Claude / KI-Assistenten:** Ausführliche Projektregeln stehen in
[`CLAUDE.md`](CLAUDE.md). Zum Einrichten genügen die vier Befehle oben; bricht
`pnpm dev:setup` ab, steht in der Meldung, was zu tun ist.
