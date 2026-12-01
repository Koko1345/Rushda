import { expect, type Page, test } from "@playwright/test";
import { arabicLetters } from "../src/shared/arabic-letters";
import { e2eAccounts, e2eMissingPronunciations } from "./accounts";
import { signInAs, trackAudio } from "./helpers";

// "Fertig, wenn" von Phase 4 (docs/ROADMAP.md): Ein Anfänger kann die
// Buchstaben-Übersicht durcharbeiten und mindestens zwei Übungstypen mit Audio
// nutzen – auch auf dem Handy.
// Diese Datei läuft in drei Projekten (playwright.config.ts): Desktop-Chrome,
// Pixel 7 (Chrome, Android) und iPhone 13 (WebKit = Safari-Engine).
// Sie ändert nichts an den Daten.

const course = "/bereiche/arabisch-lesen/das-arabische-alphabet";
const nameByChar = new Map(arabicLetters.map((l) => [l.char, l.name]));

/** Kein waagerechtes Scrollen – auf dem Handy wichtig. */
async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("Buchstaben-Übersicht: der Reihe nach durcharbeiten, mit Ton", async ({
  page,
}) => {
  const audio = await trackAudio(page);
  await page.goto("/buchstaben");
  const letters = page.getByRole("list", { name: "Buchstaben" });
  await expect(letters.getByRole("listitem")).toHaveCount(28);
  await expect(letters.getByRole("listitem").first()).toContainText("Alif");
  await expectNoHorizontalScroll(page);

  // Antippen der Kachel spielt den Namen; der Info-Knopf führt zur Seite.
  const alif = letters.getByRole("button", { name: "Name von Alif anhören" });
  await alif.click();
  await expect(alif).toHaveAttribute("data-plays", "1");
  await expect(page).toHaveURL("/buchstaben");
  await letters.getByRole("link", { name: "Infos zu Bā" }).click();
  await expect(page).toHaveURL("/buchstaben/ba", { timeout: 20_000 });
  await page.goto("/buchstaben");

  // Längere Wartezeit: Der Testserver (`next dev`) übersetzt eine Seite beim
  // ersten Aufruf erst – das kann ein paar Sekunden dauern.
  await page.getByRole("link", { name: "Der Reihe nach lernen" }).click();
  await expect(page).toHaveURL("/buchstaben/alif", { timeout: 20_000 });
  await page.getByRole("link", { name: "Weiter: Bā" }).click();
  await expect(page).toHaveURL("/buchstaben/ba", { timeout: 20_000 });
  await expect(page.getByText("Buchstabe 2 von 28")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Formen" }).getByRole("listitem"),
  ).toHaveCount(4);
  // Makhraj: Querschnitt mit der Stelle „Beide Lippen“.
  const makhraj = page.getByRole("region", { name: "Wo entsteht der Laut?" });
  await expect(
    makhraj.getByRole("img", {
      name: /ب entsteht an der Stelle „Beide Lippen“/,
    }),
  ).toBeVisible();
  await expect(makhraj.getByText("aš-Šafatān").first()).toBeVisible();
  await expectNoHorizontalScroll(page);

  const ba = page.getByRole("button", { name: "ba anhören" });
  await ba.click();
  await expect(ba).toHaveAttribute("data-plays", "1");
  expect(await audio.endedCount()).toBe(1);
});

test("Studentin: Wort Silbe für Silbe, mit Ton", async ({ page }) => {
  await signInAs(page, e2eAccounts.student);
  const audio = await trackAudio(page);
  // Level 1 hat seit 01.12.2026 keine Silben-Übung mehr → Level 2.
  await page.goto("/bereiche/arabisch-lesen/lesen-mit-allen-zeichen/tanwin");
  const exercise = page.getByRole("region", { name: "Wörter mit Tanwīn" });
  await exercise.getByRole("button", { name: "Erste Silbe" }).click();
  await expect(exercise.getByText("Silbe 1 von 3")).toBeVisible();
  await expect.poll(audio.endedCount).toBe(1);
  for (const step of [2, 3]) {
    await exercise.getByRole("button", { name: "Nächste Silbe" }).click();
    await expect(exercise.getByText(`Silbe ${step} von 3`)).toBeVisible();
    await expect.poll(audio.endedCount).toBe(step);
  }
  await exercise.getByRole("button", { name: "Ganzes Wort" }).click();
  await expect(exercise.getByText("qalamun")).toBeVisible();
  await expect(exercise.getByText("„ein Stift“")).toBeVisible();
  await expect.poll(audio.endedCount).toBe(4);
  await expectNoHorizontalScroll(page);
});

test("Studentin: „Alle 28 Buchstaben“ – alles richtig, mit Ton", async ({
  page,
}) => {
  // 20 Fragen, nach jeder wird auf den Ton gewartet – in WebKit über 30 s.
  test.slow();
  await signInAs(page, e2eAccounts.student);
  const audio = await trackAudio(page);
  await page.goto(`${course}/aufgaben-zu-den-buchstaben`);
  // Vier Aufgaben mit je sieben Buchstaben, dann alle 28.
  await expect(
    page.getByRole("region", { name: /^Buchstaben \d+–\d+:/ }),
  ).toHaveCount(4);
  const exercise = page.getByRole("region", { name: "Alle 28 Buchstaben" });
  await exercise.getByRole("button", { name: "Übung starten" }).click();

  let sounds = 0;
  for (let question = 1; question <= 20; question++) {
    await expect(exercise.getByText(`Frage ${question} von 20`)).toBeVisible();
    const shown = (await exercise
      .getByTestId("exercise-prompt")
      .textContent())!.trim();
    const name = nameByChar.get(shown)!;
    await exercise.getByRole("button", { name, exact: true }).click();
    await expect(exercise.getByRole("status")).toHaveText("Richtig!");
    // Nach der Antwort ertönt der Name des Buchstabens (für Sīn gibt es im
    // Test absichtlich keine Aufnahme).
    if (shown !== "س") sounds++;
    await expect.poll(audio.endedCount).toBe(sounds);
    await exercise
      .getByRole("button", {
        name: question < 20 ? "Weiter" : "Ergebnis ansehen",
      })
      .click();
  }
  await expect(exercise.getByText("20 von 20 richtig")).toBeVisible();
});

test("Studentin: Harakat lesen – eine falsche Antwort wird erklärt", async ({
  page,
}) => {
  // 28 Fragen mit Ton – länger als die üblichen 30 Sekunden.
  test.setTimeout(90_000);
  await signInAs(page, e2eAccounts.student);
  const audio = await trackAudio(page);
  await page.goto(`${course}/kurze-vokale`);
  const exercise = page.getByRole("region", {
    name: "Harakat lesen: alle Buchstaben",
  });
  await exercise.getByRole("button", { name: "Übung starten" }).click();

  // Jeder Buchstabe einmal (seit 01.12.2026 eine Aufgabe mit 28 Silben).
  const readings = new Map([
    ["أَ", "ʾa"],
    ["بِ", "bi"],
    ["تُ", "tu"],
    ["ثَ", "tha"],
    ["جِ", "dschi"],
    ["حُ", "ḥu"],
    ["خَ", "cha"],
    ["دِ", "di"],
    ["ذُ", "dhu"],
    ["رَ", "ra"],
    ["زِ", "zi"],
    ["سُ", "su"],
    ["شَ", "scha"],
    ["صِ", "ṣi"],
    ["ضُ", "ḍu"],
    ["طَ", "ṭa"],
    ["ظِ", "ẓi"],
    ["عُ", "ʿu"],
    ["غَ", "gha"],
    ["فِ", "fi"],
    ["قُ", "qu"],
    ["كَ", "ka"],
    ["لِ", "li"],
    ["مُ", "mu"],
    ["نَ", "na"],
    ["هِ", "hi"],
    ["وُ", "wu"],
    ["يَ", "ya"],
  ]);
  const missing = new Set<string>(e2eMissingPronunciations);
  let heard = 0;
  for (let question = 1; question <= 28; question++) {
    const shown = (await exercise
      .getByTestId("exercise-prompt")
      .textContent())!;
    const correct = readings.get(shown.trim().normalize("NFC"))!;
    const answers = exercise.getByRole("group", { name: "Antworten" });
    if (question === 1) {
      // Absichtlich falsch: irgendeine andere Antwort.
      await answers
        .getByRole("button")
        .filter({ hasNotText: new RegExp(`^${correct}$`) })
        .first()
        .click();
      await expect(exercise.getByRole("status")).toContainText(
        `Leider falsch – richtig ist: ${correct}`,
      );
    } else {
      await answers.getByRole("button", { name: correct, exact: true }).click();
      await expect(exercise.getByRole("status")).toHaveText("Richtig!");
    }
    // Danach ertönt die richtige Aussprache – außer bei den Silben, deren
    // Aufnahme in der Test-Datenbank absichtlich fehlt (Upload-Test).
    if (!missing.has(shown.trim().normalize("NFC"))) heard++;
    await expect.poll(audio.endedCount).toBe(heard);
    await exercise
      .getByRole("button", {
        name: question < 28 ? "Weiter" : "Fehler wiederholen",
      })
      .click();
  }
  // Die falsch beantwortete Frage kommt noch einmal – bis sie sitzt.
  await expect(
    exercise.getByText("Wiederholung · Frage 1 von 1"),
  ).toBeVisible();
  const shown = (await exercise.getByTestId("exercise-prompt").textContent())!;
  await exercise
    .getByRole("group", { name: "Antworten" })
    .getByRole("button", {
      name: readings.get(shown.trim().normalize("NFC"))!,
      exact: true,
    })
    .click();
  await expect(exercise.getByRole("status")).toHaveText("Richtig!");
  await exercise.getByRole("button", { name: "Ergebnis ansehen" }).click();
  await expect(
    exercise.getByText("Beim ersten Versuch: 27 von 28 richtig"),
  ).toBeVisible();
  await expect(
    exercise.getByText(/jetzt hast du alle Fragen richtig/),
  ).toBeVisible();
  await expectNoHorizontalScroll(page);
});
