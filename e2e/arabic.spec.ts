import { expect, type Page, test } from "@playwright/test";
import { e2eAccounts } from "./accounts";
import { testFiles } from "./fixtures";
import { signInAs, trackAudio } from "./helpers";

// Phase 4 – Rechte und Verwaltung: Aussprache-Bibliothek (nur Admin lädt hoch),
// Übungen anlegen (zugewiesene Lehrerin) und was Besucher NICHT bekommen.
// Die Tests bauen aufeinander auf → nacheinander ausführen.
test.describe.configure({ mode: "serial" });

const course = "/bereiche/arabisch-lesen/das-arabische-alphabet";

async function lessonId(page: Page, slug: string) {
  const response = await page.request.get(
    `/api/v1/sections/arabisch-lesen/courses/das-arabische-alphabet/lessons/${slug}`,
  );
  expect(response.ok()).toBe(true);
  return (await response.json()).id as string;
}

test("Besucher bekommen bei gesperrten Lektionen keine Übungen – nur die Anzahl", async ({
  page,
}) => {
  await page.goto(`${course}/aufgaben-zu-den-buchstaben`);
  await expect(page.getByText(/dazu gehören hier .*5 Übungen/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Übung starten" })).toHaveCount(
    0,
  );
  const html = await page.content();
  expect(html).not.toContain("Buchstaben 1–7");
  expect(html).not.toContain("LETTER_RECOGNITION");

  const api = await page.request.get(
    "/api/v1/sections/arabisch-lesen/courses/das-arabische-alphabet/lessons/aufgaben-zu-den-buchstaben",
  );
  const lesson = await api.json();
  expect(lesson.exercises).toEqual([]);
  expect(lesson.audio).toEqual({});
  expect(lesson.hiddenExerciseCount).toBe(5);
});

test("die Buchstaben-API liefert Formen und signierte Aufnahmen", async ({
  request,
}) => {
  const response = await request.get("/api/v1/alphabet");
  expect(response.ok()).toBe(true);
  const alphabet = await response.json();
  expect(alphabet.letters).toHaveLength(28);
  expect(alphabet.letters[1]).toMatchObject({
    id: "ba",
    forms: { initial: "بـ", medial: "ـبـ", final: "ـب" },
  });
  expect(alphabet.audio["بَ"]).toContain("X-Amz-Signature=");
  // Für Sīn gibt es (noch) keine Aufnahme.
  expect(alphabet.audio["سَ"]).toBeUndefined();
});

test("Studenten kommen nicht in die Aussprache-Bibliothek", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.student);
  const response = await page.goto("/verwaltung/aussprache");
  expect(response?.status()).toBe(404);
});

test("Lehrerin sieht, was fehlt – kann aber nichts hochladen", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto("/verwaltung/aussprache");
  const missing = page.getByRole("list", { name: "Fehlende Aufnahmen" });
  await expect(missing.getByText("سَ", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Neue Aufnahme" }),
  ).toHaveCount(0);
  await expect(page.getByText("Aufnahme hochladen")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Löschen" })).toHaveCount(0);
});

test("Admin: falsche Datei wird abgelehnt, echte Aufnahme ergänzt die Lücke", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto("/verwaltung/aussprache");

  // 1. Ein PDF, das sich als WAV ausgibt → abgelehnt (Prüfung der ersten Bytes).
  await page.getByLabel("Arabischer Text").fill("سِ");
  await page
    .getByLabel("Aufnahme", { exact: true })
    .setInputFiles(testFiles.pdfAsWav);
  await page.getByRole("button", { name: "Hochladen", exact: true }).click();
  await expect(page.getByText(/passt nicht zum Dateityp/)).toBeVisible({
    timeout: 30_000,
  });

  // 2. Echte WAV-Datei für „سَ“ direkt aus der Liste „Fehlt noch“.
  const missing = page.getByRole("list", { name: "Fehlende Aufnahmen" });
  await missing
    .getByLabel("Aufnahme hochladen: سَ")
    .setInputFiles(testFiles.wav);
  // Der Eintrag verschwindet aus „Fehlt noch“ – die Meldung steht darüber.
  await expect(
    page.getByRole("status").filter({ hasText: "Aufnahme gespeichert: سَ" }),
  ).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(missing.getByText("سَ", { exact: true })).toHaveCount(0);
  await expect(missing.getByText("سِ", { exact: true })).toBeVisible();
  const present = page.getByRole("list", { name: "Vorhandene Aufnahmen" });
  await expect(present.getByText("سَ", { exact: true })).toBeVisible();

  // 3. Auf der Buchstabenseite spielt die neue Aufnahme; „si“ hat noch keine.
  const audio = await trackAudio(page);
  await page.goto("/buchstaben/sin");
  await page.getByRole("button", { name: "sa anhören" }).click();
  await expect.poll(audio.endedCount).toBe(1);
  await expect(
    page.getByRole("button", { name: "si anhören (noch keine Aufnahme)" }),
  ).toBeDisabled();
});

test("Lehrerin legt eine Übung an – mit Fehlerhinweis und Harakat-Tasten", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  const id = await lessonId(page, "kurze-vokale");
  await page.goto(`/verwaltung/lektionen/${id}`);
  // Der Typ-Link, nicht die vorhandene Übung „Harakat lesen: alle Buchstaben“.
  await page.getByRole("link", { name: /^\+ Harakat lesen/ }).click();
  await expect(page.getByRole("heading", { name: "Neue Übung" })).toBeVisible();

  // Silbe 1: „ب“ tippen, Sukun über die Harakat-Taste anhängen.
  await page.getByLabel("Silbe 1 (Arabisch)").fill("ب");
  await page.getByRole("button", { name: "Sukun einfügen" }).click();
  await expect(page.getByLabel("Silbe 1 (Arabisch)")).toHaveValue("بْ");
  await page.getByLabel("Umschrift 1").fill("b");
  // Erst jetzt (die Taste hat funktioniert → React ist geladen) den Titel
  // ändern – sonst überschreibt das Laden der Seite die Eingabe.
  await page.getByLabel("Titel").fill("Sukun-Probe");
  // Silbe 2: versehentlich lateinisch → genauer Fehlerhinweis.
  await page.getByLabel("Silbe 2 (Arabisch)").fill("ma");
  await page.getByLabel("Umschrift 2").fill("ma");
  await page.getByRole("button", { name: "Übung anlegen" }).click();
  await expect(
    page.getByText("Silbe 2, Arabisch: Muss arabische Schrift enthalten."),
  ).toBeVisible();

  await page.getByLabel("Silbe 2 (Arabisch)").fill("مَ");
  await page.getByRole("button", { name: "Übung anlegen" }).click();
  await expect(page).toHaveURL(`/verwaltung/lektionen/${id}#uebungen`);
  await expect(
    page.getByRole("list", { name: "Übungen" }).getByText("Sukun-Probe"),
  ).toBeVisible();
});

test("die neue Übung ist für Studenten sichtbar", async ({ page }) => {
  await signInAs(page, e2eAccounts.student);
  await page.goto(`${course}/kurze-vokale`);
  await expect(page.getByRole("region", { name: "Sukun-Probe" })).toBeVisible();
});

test("eine Lektion mit Übungen lässt sich nicht löschen", async ({ page }) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto(
    `/verwaltung/lektionen/${await lessonId(page, "kurze-vokale")}`,
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Lektion löschen" }).click();
  await expect(page.getByText(/enthält noch Übungen/)).toBeVisible();
});

test("die Lehrerin löscht ihre Übung wieder", async ({ page }) => {
  await signInAs(page, e2eAccounts.teacher);
  const id = await lessonId(page, "kurze-vokale");
  await page.goto(`/verwaltung/lektionen/${id}`);
  await page
    .getByRole("list", { name: "Übungen" })
    .getByRole("link", { name: "Sukun-Probe" })
    .click();
  await expect(page.getByLabel("Silbe 1 (Arabisch)")).toHaveValue("بْ");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Übung löschen" }).click();
  await expect(page).toHaveURL(`/verwaltung/lektionen/${id}#uebungen`);
  await expect(
    page.getByRole("list", { name: "Übungen" }).getByText("Sukun-Probe"),
  ).toHaveCount(0);
});

test("Admin lädt mehrere Aufnahmen auf einmal hoch – Zuordnung über den Dateinamen", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.admin);
  await page.goto("/verwaltung/aussprache");
  const missing = page.getByRole("list", { name: "Fehlende Aufnahmen" });
  // Nach dem vorigen Test fehlen noch „س“, „سِ“ und „سُ“.
  for (const text of ["س", "سِ", "سُ"]) {
    await expect(missing.getByText(text, { exact: true })).toBeVisible();
  }

  const wav = testFiles.wav.buffer;
  await page.getByLabel(/Dateien \(bis zu/).setInputFiles([
    { name: "si.wav", mimeType: "audio/wav", buffer: wav },
    { name: "su.wav", mimeType: "audio/wav", buffer: wav },
    { name: "Aufnahme 7.wav", mimeType: "audio/wav", buffer: wav },
    // Ein PDF als „sa.wav“: wird zugeordnet (سَ hat schon eine Aufnahme),
    // aber vom Server abgelehnt – die anderen laufen trotzdem durch.
    { ...testFiles.pdfAsWav, name: "sa.wav" },
  ]);

  const rows = page.getByRole("list", { name: "Gewählte Aufnahmen" });
  await expect(
    rows
      .getByRole("listitem", { name: "si.wav" })
      .locator("span[lang=ar]")
      .first(),
  ).toHaveText("سِ");
  await expect(
    rows
      .getByRole("listitem", { name: "sa.wav" })
      .getByText("Ersetzt die vorhandene Aufnahme."),
  ).toBeVisible();
  const unknown = rows.getByRole("listitem", { name: "Aufnahme 7.wav" });
  await expect(unknown.getByText(/Kein passender Text/)).toBeVisible();
  // Drei sind bereit; die unbekannte Datei bekommt ihren Text von Hand.
  await expect(
    page.getByRole("button", { name: "Alle hochladen (3)" }),
  ).toBeVisible();
  await unknown
    .getByLabel("Text für Aufnahme 7.wav", { exact: true })
    .selectOption({ value: "س" });
  await page.getByRole("button", { name: "Alle hochladen (4)" }).click();

  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "3 Aufnahmen gespeichert, 1 mit Fehler" }),
  ).toBeVisible({ timeout: 60_000 });
  await expect(
    rows
      .getByRole("listitem", { name: "sa.wav" })
      .getByText(/passt nicht zum Dateityp/),
  ).toBeVisible();

  await page.reload();
  for (const text of ["س", "سِ", "سُ"]) {
    await expect(missing.getByText(text, { exact: true })).toHaveCount(0);
  }
});

test("Lehrer sehen das Hochladen mehrerer Aufnahmen nicht", async ({
  page,
}) => {
  await signInAs(page, e2eAccounts.teacher);
  await page.goto("/verwaltung/aussprache");
  await expect(
    page.getByRole("heading", { name: "Fehlt noch", exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Mehrere Aufnahmen hochladen" }),
  ).toHaveCount(0);
});
